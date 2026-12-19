import useNotificationMutation from '../../hooks/useNotificationMutation'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import { ROUTES } from '../../routes/routeConfig'
import {
  getMemberAttendance,
  getMemberNotifications,
  getMemberOverview,
  getMemberPayments,
  markAllMemberNotificationsRead,
  markMemberNotificationRead,
} from '../../services/memberDashboard.service'
import {
  buildMemberAttendanceParams,
  getMemberDashboardErrorMessage,
} from '../../services/memberDashboardApiContract'
import useAuth from '../../context/useAuth'
import './MemberDashboardPage.css'

const HISTORY_PAGE_SIZE = 10
const NOTIFICATION_PAGE_SIZE = 5

const useDashboardResource = (loader, key) => {
  const [snapshot, setSnapshot] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    loader(controller.signal)
      .then((data) => {
        if (active) {
          setSnapshot({ key, status: 'success', data, error: null })
        }
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setSnapshot({ key, status: 'error', data: null, error })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [key, loader, retryCount])

  const retry = useCallback(() => {
    setRetryCount((count) => count + 1)
  }, [])

  if (snapshot?.key !== key) {
    return { status: 'loading', data: null, error: null, retry }
  }

  return { ...snapshot, retry }
}

const formatDate = (value) => {
  if (!value) {
    return '—'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value))
}

const formatDateTime = (value) => {
  if (!value) {
    return '—'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(value))
}

const formatMoney = (amount, currency) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount)

const capitalize = (value) =>
  value.charAt(0).toUpperCase() + value.slice(1)

const StatusLabel = ({ children, tone = 'default' }) => (
  <span className={`member-status member-status--${tone}`}>
    {children}
  </span>
)

const RequestState = ({ resource, scope, empty = false, children }) => {
  if (resource.status === 'loading') {
    return (
      <div className="member-request-state" role="status">
        <span className="member-loader" aria-hidden="true" />
        <span>Loading {scope}…</span>
      </div>
    )
  }

  if (resource.status === 'error') {
    return (
      <div className="member-request-state member-request-state--error" role="alert">
        <p>{getMemberDashboardErrorMessage(resource.error, scope)}</p>
        <Button size="sm" variant="secondary" onClick={resource.retry}>
          Retry
        </Button>
      </div>
    )
  }

  if (empty) {
    return (
      <div className="member-empty-state">
        <span className="member-empty-state__mark" aria-hidden="true">—</span>
        <p>{children}</p>
      </div>
    )
  }

  return children
}

const Pagination = ({ pagination, onPageChange, label }) => {
  if (!pagination || pagination.totalPages <= 1) {
    return null
  }

  return (
    <nav className="member-pagination" aria-label={`${label} pages`}>
      <span>
        Page {pagination.page} of {pagination.totalPages}
        <span className="member-pagination__total"> · {pagination.total} records</span>
      </span>
      <div>
        <Button
          size="sm"
          variant="secondary"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
          aria-label={`Previous ${label} page`}
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
          aria-label={`Next ${label} page`}
        >
          Next
        </Button>
      </div>
    </nav>
  )
}

const SectionHeading = ({ eyebrow, title, action }) => (
  <header className="member-section-heading">
    <div>
      <span className="member-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
    </div>
    {action}
  </header>
)

const MemberDashboardPage = () => {
  const { logout } = useAuth()
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [paymentPage, setPaymentPage] = useState(1)
  const [attendancePage, setAttendancePage] = useState(1)
  const [notificationPage, setNotificationPage] = useState(1)
  const [attendanceStartInput, setAttendanceStartInput] = useState('')
  const [attendanceEndInput, setAttendanceEndInput] = useState('')
  const [attendanceFilterError, setAttendanceFilterError] = useState('')
  const [attendanceFilters, setAttendanceFilters] = useState({})

  const loadOverview = useCallback(
    (signal) => getMemberOverview({ signal }),
    [],
  )
  const loadPayments = useCallback(
    (signal) => getMemberPayments(
      { page: paymentPage, limit: HISTORY_PAGE_SIZE },
      { signal },
    ),
    [paymentPage],
  )
  const loadAttendance = useCallback(
    (signal) => getMemberAttendance(
      {
        page: attendancePage,
        limit: HISTORY_PAGE_SIZE,
        ...attendanceFilters,
      },
      { signal },
    ),
    [attendanceFilters, attendancePage],
  )
  const loadNotifications = useCallback(
    (signal) => getMemberNotifications(
      { page: notificationPage, limit: NOTIFICATION_PAGE_SIZE },
      { signal },
    ),
    [notificationPage],
  )

  const overview = useDashboardResource(loadOverview, 'overview')
  const payments = useDashboardResource(loadPayments, `payments-${paymentPage}`)
  const attendance = useDashboardResource(
    loadAttendance,
    `attendance-${attendancePage}-${attendanceFilters.startDate || ''}-${attendanceFilters.endDate || ''}`,
  )
  const notifications = useDashboardResource(
    loadNotifications,
    `notifications-${notificationPage}`,
  )

  const mutation = useNotificationMutation(
    markMemberNotificationRead,
    markAllMemberNotificationsRead,
    () => {
      overview.retry()
      notifications.retry()
    },
  )

  const closeMobileNavigation = () => setMobileNavigationOpen(false)

  const handleLogout = async () => {
    setLogoutError('')

    try {
      await logout()
    } catch {
      setLogoutError('Sign out failed. You may still be signed in. Please try signing out again.')
    }
  }

  const handleAttendanceFilter = (event) => {
    event.preventDefault()
    setAttendanceFilterError('')

    try {
      const filters = buildMemberAttendanceParams({
        startDate: attendanceStartInput || undefined,
        endDate: attendanceEndInput || undefined,
        page: 1,
        limit: HISTORY_PAGE_SIZE,
      })
      setAttendancePage(1)
      setAttendanceFilters({
        ...(filters.startDate ? { startDate: filters.startDate } : {}),
        ...(filters.endDate ? { endDate: filters.endDate } : {}),
      })
    } catch (error) {
      setAttendanceFilterError(error.message)
    }
  }

  const clearAttendanceFilter = () => {
    setAttendanceStartInput('')
    setAttendanceEndInput('')
    setAttendanceFilterError('')
    setAttendancePage(1)
    setAttendanceFilters({})
  }

  const navItems = [
    { href: '#dashboard-top', label: 'Dashboard', icon: '▦' },
    { href: '#my-membership', label: 'My Membership', icon: '▣' },
    { href: '#attendance', label: 'Attendance', icon: '◷' },
    { href: '#payment-history', label: 'Payment History', icon: '▤' },
    {
      href: '#notifications',
      label: 'Notifications',
      icon: '◉',
      count: overview.data?.notifications.unreadCount,
    },
    { to: ROUTES.memberProfile, label: 'My Profile', icon: '○' },
  ]

  const memberName = overview.data?.profile.name
  const currentMembership = overview.data?.membership.current
  const previousMemberships = overview.data?.membership.previous || []
  const unreadCount = overview.data?.notifications.unreadCount

  return (
    <div className="member-dashboard">
      {mobileNavigationOpen && (
        <div
          className="member-mobile-overlay"
          onClick={closeMobileNavigation}
          role="presentation"
        >
          <aside
            className="member-sidebar member-sidebar--mobile"
            aria-label="Member navigation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="member-brand">
              <span className="member-brand__mark" aria-hidden="true">F</span>
              <span className="member-brand__name">FITZONE</span>
              <button
                type="button"
                className="member-icon-button member-mobile-close"
                aria-label="Close navigation"
                onClick={closeMobileNavigation}
              >
                ×
              </button>
            </div>
            <MemberNavigation
              items={navItems}
              onNavigate={closeMobileNavigation}
            />
            <div className="member-sidebar__footer">
              <button type="button" className="member-nav-link" onClick={handleLogout}>
                <span className="member-nav-link__icon" aria-hidden="true">↪</span>
                <span>Sign out</span>
              </button>
              {logoutError && <p className="member-logout-error" role="alert">{logoutError}</p>}
            </div>
          </aside>
        </div>
      )}

      <aside className="member-sidebar member-sidebar--desktop">
        <div>
          <div className="member-brand">
            <span className="member-brand__mark" aria-hidden="true">F</span>
            <span className="member-brand__name">FITZONE</span>
            <span className="member-role">MEMBER</span>
          </div>
          <MemberNavigation
            items={navItems}
            onNavigate={closeMobileNavigation}
          />
        </div>
        <div className="member-sidebar__footer">
          <button type="button" className="member-nav-link" onClick={handleLogout}>
            <span className="member-nav-link__icon" aria-hidden="true">↪</span>
            <span>Sign out</span>
          </button>
          {logoutError && <p className="member-logout-error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      <div className="member-main">
        <header className="member-topbar" id="dashboard-top">
          <div className="member-topbar__title">
            <button
              type="button"
              className="member-icon-button member-menu-button"
              aria-label="Open navigation"
              aria-expanded={mobileNavigationOpen}
              onClick={() => setMobileNavigationOpen(true)}
            >
              ☰
            </button>
            <div>
              <h1>{memberName ? `Welcome back, ${memberName}` : 'Member dashboard'}</h1>
              <p>{formatDate(new Date().toISOString())}</p>
            </div>
          </div>
          <a className="member-topbar__link" href="#notifications">
            <span aria-hidden="true">◉</span>
            <span className="member-topbar__link-label">Notifications</span>
            {typeof unreadCount === 'number' && unreadCount > 0 && (
              <span className="member-count">{unreadCount}</span>
            )}
          </a>
        </header>

        <main className="member-content">
          <RequestState resource={overview} scope="your dashboard">
            {overview.data && (
              <section id="my-membership" className="member-section">
                  <div className="member-membership-card">
                    <div className="member-membership-card__main">
                      <div className="member-membership-card__heading">
                        <div>
                          <span className="member-eyebrow">MEMBERSHIP OVERVIEW</span>
                          <h2>{currentMembership?.plan?.name || 'Your membership'}</h2>
                        </div>
                        {currentMembership
                          ? <StatusLabel tone="primary">Active</StatusLabel>
                          : <StatusLabel>No active membership</StatusLabel>}
                      </div>

                      {currentMembership ? (
                        <>
                          <div className="member-membership-details">
                            <div>
                              <span>START DATE</span>
                              <strong>{formatDate(currentMembership.startDate)}</strong>
                            </div>
                            <div>
                              <span>EXPIRY DATE</span>
                              <strong>{formatDate(currentMembership.endDate)}</strong>
                            </div>
                            <div>
                              <span>TIME REMAINING</span>
                              <strong className="member-highlight">
                                {currentMembership.expiresInDays === null
                                  ? '—'
                                  : `${currentMembership.expiresInDays} days`}
                              </strong>
                            </div>
                            <div>
                              <span>PLAN LENGTH</span>
                              <strong>
                                {currentMembership.plan?.durationDays
                                  ? `${currentMembership.plan.durationDays} days`
                                  : '—'}
                              </strong>
                            </div>
                          </div>
                          <p className="member-membership-note">
                            Membership details reflect the latest information available in your account.
                          </p>
                        </>
                      ) : (
                        <div className="member-no-membership">
                          <p>No current active membership is available on your account.</p>
                          <Link to={ROUTES.membershipPlans} className="member-text-link">
                            Browse membership plans <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="member-panel member-membership-history">
                    <SectionHeading eyebrow="ACCOUNT HISTORY" title="Previous memberships" />
                    {previousMemberships.length > 0 ? (
                      <div className="member-history-list">
                        {previousMemberships.map((membership) => (
                          <article className="member-history-item" key={membership.id}>
                            <div>
                              <h3>{membership.plan?.name || 'Membership'}</h3>
                              <p>{formatDate(membership.startDate)} – {formatDate(membership.endDate)}</p>
                            </div>
                            <StatusLabel>{capitalize(membership.status)}</StatusLabel>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="member-empty-state">
                        <span className="member-empty-state__mark" aria-hidden="true">—</span>
                        <p>No previous memberships are available.</p>
                      </div>
                    )}
                  </div>
              </section>
            )}
          </RequestState>

          <section id="attendance" className="member-panel member-section">
                  <SectionHeading
                    eyebrow="VISIT HISTORY"
                    title="Attendance"
                    action={(
                      <span className="member-date-note">Date filters use inclusive UTC calendar dates.</span>
                    )}
                  />
                  <form className="member-filter-form" onSubmit={handleAttendanceFilter}>
                    <label>
                      <span>From</span>
                      <input
                        type="date"
                        value={attendanceStartInput}
                        onChange={(event) => setAttendanceStartInput(event.target.value)}
                        aria-label="Attendance start date, UTC"
                      />
                    </label>
                    <label>
                      <span>To</span>
                      <input
                        type="date"
                        value={attendanceEndInput}
                        onChange={(event) => setAttendanceEndInput(event.target.value)}
                        aria-label="Attendance end date, UTC"
                      />
                    </label>
                    <Button type="submit" size="sm">Apply dates</Button>
                    {(attendanceFilters.startDate || attendanceFilters.endDate) && (
                      <Button type="button" variant="secondary" size="sm" onClick={clearAttendanceFilter}>
                        Clear
                      </Button>
                    )}
                  </form>
                  {attendanceFilterError && (
                    <p className="member-inline-error" role="alert">{attendanceFilterError}</p>
                  )}
                  <RequestState
                    resource={attendance}
                    scope="attendance"
                    empty={attendance.status === 'success' && attendance.data.attendance.length === 0}
                  >
                    {attendance.data?.attendance.length > 0 && (
                      <>
                        <div className="member-table-wrap">
                          <table className="member-table">
                            <thead>
                              <tr>
                                <th>Date (UTC)</th>
                                <th>Check-in</th>
                                <th>Check-out</th>
                                <th>Gym</th>
                                <th>Method</th>
                              </tr>
                            </thead>
                            <tbody>
                              {attendance.data.attendance.map((entry) => (
                                <tr key={entry.id}>
                                  <td>{formatDate(entry.attendanceDate)}</td>
                                  <td>{formatDateTime(entry.checkIn)}</td>
                                  <td>{entry.checkOut ? formatDateTime(entry.checkOut) : 'In progress'}</td>
                                  <td>{entry.gymName || 'Gym'}</td>
                                  <td>{entry.method === 'QR' ? 'QR check-in' : 'Staff check-in'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <Pagination
                          pagination={attendance.data.pagination}
                          onPageChange={setAttendancePage}
                          label="attendance"
                        />
                      </>
                    )}
                    {attendance.status === 'success' && attendance.data.attendance.length === 0 && (
                      <>No attendance records were found for this date range.</>
                    )}
                  </RequestState>
          </section>

          <section id="payment-history" className="member-panel member-section">
                  <SectionHeading eyebrow="BILLING & INVOICES" title="Payment history" />
                  <RequestState
                    resource={payments}
                    scope="payment history"
                    empty={payments.status === 'success' && payments.data.payments.length === 0}
                  >
                    {payments.data?.payments.length > 0 && (
                      <>
                        <div className="member-table-wrap">
                          <table className="member-table">
                            <thead>
                              <tr>
                                <th>Date</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th>Invoice</th>
                              </tr>
                            </thead>
                            <tbody>
                              {payments.data.payments.map((payment) => (
                                <tr key={payment.id}>
                                  <td>{formatDateTime(payment.createdAt)}</td>
                                  <td className="member-payment-amount">
                                    {formatMoney(payment.amount, payment.currency)}
                                  </td>
                                  <td>
                                    <StatusLabel tone={payment.status === 'completed' ? 'primary' : 'default'}>
                                      {capitalize(payment.status)}
                                    </StatusLabel>
                                  </td>
                                  <td>
                                    {payment.status === 'completed' && payment.invoice
                                      ? (
                                        <Link
                                          to={ROUTES.invoiceDetail.replace(
                                            ':invoiceNumber',
                                            encodeURIComponent(
                                              payment.invoice.invoiceNumber,
                                            ),
                                          )}
                                        >
                                          {payment.invoice.invoiceNumber}
                                        </Link>
                                      )
                                      : 'Not available'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <Pagination
                          pagination={payments.data.pagination}
                          onPageChange={setPaymentPage}
                          label="payment history"
                        />
                      </>
                    )}
                    {payments.status === 'success' && payments.data.payments.length === 0 && (
                      <>No payment history is available yet.</>
                    )}
                  </RequestState>
          </section>

          <section id="notifications" className="member-panel member-section">
                  <SectionHeading
                    eyebrow="ACCOUNT UPDATES"
                    title="Notifications"
                    action={(
                      <div className="member-notification-actions">
                        <span className="member-unread-count">
                          {typeof notifications.data?.unreadCount === 'number'
                            ? `${notifications.data.unreadCount} unread`
                            : typeof unreadCount === 'number'
                              ? `${unreadCount} unread`
                              : 'Unread count unavailable'}
                        </span>
                        {typeof notifications.data?.unreadCount === 'number'
                          && notifications.data.unreadCount > 0 ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={mutation.busy}
                              onClick={mutation.markAll}
                            >
                              Mark all read
                            </Button>
                          ) : null}
                      </div>
                    )}
                  />
                  {mutation.retry && (
                    <div role="alert">
                      Could not mark notifications as read.{' '}
                      <Button size="sm" variant="secondary" onClick={mutation.retry}>Retry</Button>
                    </div>
                  )}
                  <RequestState
                    resource={notifications}
                    scope="notifications"
                    empty={notifications.status === 'success' && notifications.data.notifications.length === 0}
                  >
                    {notifications.data?.notifications.length > 0 && (
                      <>
                        <div className="member-notification-list">
                          {notifications.data.notifications.map((notification) => (
                            <article
                              className={`member-notification${notification.isRead ? '' : ' member-notification--unread'}`}
                              key={notification.id}
                            >
                              <div className="member-notification__marker" aria-hidden="true" />
                              <div className="member-notification__body">
                                <div className="member-notification__heading">
                                  <h3>{notification.title}</h3>
                                  <time dateTime={notification.createdAt}>
                                    {formatDateTime(notification.createdAt)}
                                  </time>
                                </div>
                                <p>{notification.message}</p>
                                <div className="member-notification__footer">
                                  <span className="member-eyebrow">{notification.type}</span>
                                  {!notification.isRead ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      disabled={mutation.busy}
                                      onClick={() => mutation.markOne(notification.id)}
                                    >
                                      Mark read
                                    </Button>
                                  ) : (
                                    <span className="member-eyebrow">Read</span>
                                  )}
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                        <Pagination
                          pagination={notifications.data.pagination}
                          onPageChange={setNotificationPage}
                          label="notifications"
                        />
                      </>
                    )}
                    {notifications.status === 'success' && notifications.data.notifications.length === 0 && (
                      <>You have no notifications.</>
                    )}
                  </RequestState>
          </section>

          {overview.data && (
            <section id="my-profile" className="member-panel member-profile member-section">
                  <SectionHeading eyebrow="ACCOUNT" title="My profile" />
                  <div className="member-profile__identity">
                    <span className="member-avatar" aria-hidden="true">
                      {overview.data.profile.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <h3>{overview.data.profile.name}</h3>
                      <p>Member account</p>
                    </div>
                  </div>
                  <dl className="member-profile__details">
                    <div>
                      <dt>Full name</dt>
                      <dd>{overview.data.profile.name}</dd>
                    </div>
                    <div>
                      <dt>Email</dt>
                      <dd>{overview.data.profile.email}</dd>
                    </div>
                    <div>
                      <dt>Phone</dt>
                      <dd>{overview.data.profile.phone || 'Not provided'}</dd>
                    </div>
                  </dl>
                  <Link className="member-text-link" to={ROUTES.memberProfile}>
                    Manage account settings
                  </Link>
            </section>
          )}
          {logoutError && <p className="member-inline-error" role="alert">{logoutError}</p>}
        </main>
      </div>
    </div>
  )
}

const MemberNavigation = ({ items, onNavigate }) => (
  <nav className="member-navigation" aria-label="Member dashboard navigation">
    {items.map((item, index) => (
      item.to ? (
        <Link
          className="member-nav-link"
          to={item.to}
          key={item.to}
          onClick={onNavigate}
        >
          <span className="member-nav-link__icon" aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
        </Link>
      ) : (
        <a
          className={`member-nav-link${index === 0 ? ' member-nav-link--active' : ''}`}
          href={item.href}
          key={item.href}
          onClick={onNavigate}
        >
          <span className="member-nav-link__icon" aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
          {typeof item.count === 'number' && item.count > 0 && (
            <span className="member-nav-count">{item.count}</span>
          )}
        </a>
      )
    ))}
  </nav>
)

export default MemberDashboardPage
