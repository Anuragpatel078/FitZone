import useNotificationMutation from '../../hooks/useNotificationMutation'
import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Dumbbell,
  Globe,
  UserPlus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  ActivityList,
  SectionHeader,
  StatisticCard,
  StatusIndicator,
} from '../../components/ownerDashboard/OwnerDashboardComponents'
import { Button, Card } from '../../components/ui'
import { getDashboardOverview } from '../../services/dashboard.service'
import {
  getOwnerNotifications,
  markAllOwnerNotificationsRead,
  markOwnerNotificationRead,
} from '../../services/dashboard.service'
import { getDashboardErrorMessage } from '../../services/dashboardApiContract'
import { ROUTES } from '../../routes/routeConfig'
import '../../layouts/OwnerDashboard.css'

const getInitialFilters = () => {
  const today = new Date().toISOString().slice(0, 10)

  return {
    gymId: '',
    startDate: `${today.slice(0, 7)}-01`,
    endDate: today,
  }
}

const formatCount = (value) => new Intl.NumberFormat('en-IN').format(value)

const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(value))

const formatDateTime = (value) => new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
}).format(new Date(value))

const formatAmount = (amount, currency) =>
  `${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(amount)} ${currency}`

const capitalize = (value) =>
  value.charAt(0).toUpperCase() + value.slice(1)

function QuickActions() {
  return (
    <section
      aria-label="Quick actions"
      className="owner-quick-actions"
      id="quick-actions"
    >
      <span className="owner-quick-actions__label">Quick Actions</span>
      <div className="owner-quick-actions__buttons">
        <Link
          className="button button--secondary button--sm owner-quick-action"
          to={ROUTES.ownerMembers}
        >
          <UserPlus size={16} aria-hidden="true" />
          Manage Members
        </Link>
        <Link
          className="button button--secondary button--sm owner-quick-action"
          to={ROUTES.ownerMembershipPlans}
        >
          <CreditCard size={16} aria-hidden="true" />
          Manage Plans
        </Link>
        <Link
          className="button button--secondary button--sm owner-quick-action"
          to={ROUTES.ownerTrainers}
        >
          <Dumbbell size={16} aria-hidden="true" />
          Add Trainer
        </Link>
        <Link
          className="button button--secondary button--sm owner-quick-action"
          to={ROUTES.ownerAttendance}
        >
          <CalendarDays size={16} aria-hidden="true" />
          Manage Attendance
        </Link>
        <Link
          className="button button--secondary button--sm owner-quick-action"
          to={ROUTES.ownerCms}
        >
          <Globe size={16} aria-hidden="true" />
          Manage Website
        </Link>
      </div>
    </section>
  )
}

function DashboardFilters({ filters, gyms, onChange }) {
  return (
    <form
      aria-label="Dashboard filters"
      className="owner-dashboard-filters"
      onSubmit={(event) => event.preventDefault()}
    >
      <label className="owner-dashboard-filter" htmlFor="dashboard-gym">
        <span>Gym</span>
        <select
          id="dashboard-gym"
          name="gymId"
          value={filters.gymId}
          onChange={onChange}
        >
          <option value="">All my gyms</option>
          {gyms.map((gym) => (
            <option key={gym.id} value={gym.id}>{gym.name}</option>
          ))}
        </select>
      </label>
      <label className="owner-dashboard-filter" htmlFor="dashboard-start-date">
        <span>From (UTC)</span>
        <input
          id="dashboard-start-date"
          name="startDate"
          type="date"
          value={filters.startDate}
          onChange={onChange}
        />
      </label>
      <label className="owner-dashboard-filter" htmlFor="dashboard-end-date">
        <span>To (UTC)</span>
        <input
          id="dashboard-end-date"
          name="endDate"
          type="date"
          value={filters.endDate}
          onChange={onChange}
        />
      </label>
    </form>
  )
}

function RevenueOverview({ overview }) {
  const revenues = overview.summary.completedRevenue

  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-revenue-panel"
      id="revenue-analytics"
    >
      <SectionHeader
        eyebrow="Revenue Analytics"
        title="Completed Revenue"
        trailing={`${formatDate(overview.period.startDate)} – ${formatDate(overview.period.endDate)} UTC`}
      />
      <p className="owner-dashboard-panel__note">
        Completed payments by payment update date (UTC), grouped by currency.
      </p>
      {revenues.length === 0 ? (
        <p className="owner-dashboard-empty" role="status">
          No completed payments were recorded in this period.
        </p>
      ) : (
        <div className="owner-payment-summary">
          {revenues.map((revenue) => (
            <div className="owner-payment-summary__item" key={revenue.currency}>
              <span>{revenue.currency} · {formatCount(revenue.paymentCount)} payments</span>
              <strong className="owner-text-primary">
                {formatAmount(revenue.amount, revenue.currency)}
              </strong>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function MembershipOverview({ summary }) {
  const metrics = [
    { label: 'Total members', value: summary.totalMembers },
    { label: 'Active memberships', value: summary.activeMemberships },
    { label: 'Expiring within 14 days', value: summary.expiringMemberships },
  ]

  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-membership-panel"
      id="membership-analytics"
    >
      <SectionHeader
        eyebrow="Subscription Metrics"
        title="Membership Overview"
      />
      <div className="owner-membership-summary">
        {metrics.map((metric) => (
          <div className="owner-membership-summary__item" key={metric.label}>
            <div>
              <span>{metric.label}</span>
              <strong>{formatCount(metric.value)}</strong>
            </div>
            <span>Live records</span>
          </div>
        ))}
      </div>
      <p className="owner-dashboard-panel__note">
        Active memberships have started and have not yet expired.
      </p>
    </Card>
  )
}

function RecentMembers({ members, showGym }) {
  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-table-panel"
      id="recent-members"
    >
      <SectionHeader
        eyebrow="Member Directory"
        title="Recent Members"
        trailing={<span>Latest {members.length} records</span>}
      />
      <div className="owner-table-scroll">
        <table className="owner-data-table owner-data-table--members">
          <caption className="sr-only">Recent member records</caption>
          <thead>
            <tr>
              <th scope="col">Member Name</th>
              <th scope="col">Email</th>
              <th scope="col">Membership Plan</th>
              <th scope="col">Started</th>
              <th scope="col">Expires</th>
              <th scope="col">Status</th>
              {showGym ? <th scope="col">Gym</th> : null}
            </tr>
          </thead>
          <tbody>
            {members.length === 0 ? (
              <tr>
                <td colSpan={showGym ? 7 : 6}>No member records found.</td>
              </tr>
            ) : members.map((member) => (
              <tr key={member.id}>
                <td>{member.name}</td>
                <td>{member.email}</td>
                <td>{member.planName || '—'}</td>
                <td>{formatDate(member.startDate)}</td>
                <td>{formatDate(member.endDate)}</td>
                <td><StatusIndicator status={capitalize(member.membershipStatus)} /></td>
                {showGym ? <td>{member.gymName || '—'}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function RecentAttendance({ attendance, showGym }) {
  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-table-panel"
      id="recent-attendance"
    >
      <SectionHeader eyebrow="Gate Logs" title="Recent Attendance" />
      <div className="owner-table-scroll">
        <table className="owner-data-table">
          <caption className="sr-only">Recent attendance records</caption>
          <thead>
            <tr>
              <th scope="col">Member Name</th>
              <th scope="col">Check-in (UTC)</th>
              <th scope="col">Check-out (UTC)</th>
              {showGym ? <th scope="col">Gym</th> : null}
            </tr>
          </thead>
          <tbody>
            {attendance.length === 0 ? (
              <tr>
                <td colSpan={showGym ? 4 : 3}>No attendance records found.</td>
              </tr>
            ) : attendance.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.memberName || 'Member unavailable'}</td>
                <td className="owner-text-primary">{formatDateTime(entry.checkIn)}</td>
                <td>{entry.checkOut ? formatDateTime(entry.checkOut) : 'Checked in'}</td>
                {showGym ? <td>{entry.gymName || '—'}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function RecentPayments({ payments, showGym }) {
  return (
    <Card
      as="section"
      className="owner-dashboard-panel owner-panel owner-table-panel"
      id="recent-transactions"
    >
      <SectionHeader eyebrow="Ledger" title="Recent Payments" />
      <div className="owner-table-scroll">
        <table className="owner-data-table owner-data-table--transactions">
          <caption className="sr-only">Recent payment records</caption>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Amount</th>
              <th scope="col">Plan</th>
              <th scope="col">Status</th>
              <th scope="col">Updated (UTC)</th>
              {showGym ? <th scope="col">Gym</th> : null}
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={showGym ? 6 : 5}>No payments found in this period.</td>
              </tr>
            ) : payments.map((payment) => (
              <tr key={payment.id}>
                <td>{payment.memberName || 'Member unavailable'}</td>
                <td className="owner-transaction-amount">
                  {formatAmount(payment.amount, payment.currency)}
                </td>
                <td>{payment.planName || '—'}</td>
                <td><StatusIndicator status={capitalize(payment.status)} /></td>
                <td>{formatDateTime(payment.updatedAt)}</td>
                {showGym ? <td>{payment.gymName || '—'}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function OwnerDashboardPage() {
  const [filters, setFilters] = useState(getInitialFilters)
  const [gyms, setGyms] = useState([])
  const [requestResult, setRequestResult] = useState(null)
  const [retryCount, setRetryCount] = useState(0)
  const [notificationPage, setNotificationPage] = useState(1)
  const [notificationResponse, setNotificationResult] = useState(null)
  const notificationKey = `${notificationPage}:${retryCount}`
  const notificationResult = notificationResponse?.key === notificationKey
    ? notificationResponse
    : { status: 'loading' }
  const dateRangeError = filters.startDate > filters.endDate
    ? 'The start date must be on or before the end date.'
    : null
  const requestKey = JSON.stringify([
    filters.gymId,
    filters.startDate,
    filters.endDate,
    retryCount,
  ])
  const currentResult = requestResult?.key === requestKey
    ? requestResult
    : null
  const overview = currentResult?.data ?? null
  const loadStatus = dateRangeError
    ? 'error'
    : currentResult?.status ?? 'loading'
  const loadError = dateRangeError
    ? new Error(dateRangeError)
    : currentResult?.error

  useEffect(() => {
    if (dateRangeError) {
      return undefined
    }

    let active = true
    const controller = new AbortController()

    getDashboardOverview(filters, { signal: controller.signal })
      .then((data) => {
        if (active) {
          setGyms(data.gyms)
          setRequestResult({
            key: requestKey,
            status: 'success',
            data,
            error: null,
          })
        }
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) {
          setRequestResult({
            key: requestKey,
            status: 'error',
            data: null,
            error,
          })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [
    filters,
    requestKey,
    dateRangeError,
  ])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    getOwnerNotifications(
      { page: notificationPage, limit: 5 },
      { signal: controller.signal },
    ).then((response) => {
      if (active) {
        setNotificationResult({
          key: notificationKey,
          status: 'success',
          data: response,
          error: null,
        })
      }
    }).catch((error) => {
      if (active && !controller.signal.aborted) {
        setNotificationResult({
          key: notificationKey,
          status: 'error',
          data: null,
          error,
        })
      }
    })
    return () => {
      active = false
      controller.abort()
    }
  }, [notificationPage, notificationKey])

  const mutation = useNotificationMutation(
    markOwnerNotificationRead,
    markAllOwnerNotificationsRead,
    () => setRetryCount((count) => count + 1),
  )

  const updateFilter = (event) => {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  return (
    <OwnerDashboardView
      {...{
        filters, gyms, updateFilter, overview, loadStatus, loadError,
        dateRangeError, setRetryCount, notificationResult, setNotificationPage, mutation,
      }}
    />
  )
}

export function OwnerDashboardView({
  filters, gyms, updateFilter, overview, loadStatus, loadError, dateRangeError,
  setRetryCount, notificationResult, setNotificationPage, mutation,
}) {
  const statistics = overview
    ? [
      {
        label: 'Total Members',
        value: formatCount(overview.summary.totalMembers),
        detail: `${overview.scope.name} · unique members with membership records`,
      },
      {
        label: 'Active Memberships',
        value: formatCount(overview.summary.activeMemberships),
        detail: 'Started and not expired',
        tone: 'primary',
      },
      {
        label: 'Expiring Memberships',
        value: formatCount(overview.summary.expiringMemberships),
        detail: 'Within the next 14 days',
        tone: overview.summary.expiringMemberships > 0 ? 'error' : undefined,
      },
      {
        label: 'Today Attendance',
        value: formatCount(overview.summary.attendanceToday.total),
        detail: `${formatCount(overview.summary.attendanceToday.currentlyCheckedIn)} currently checked in · UTC`,
      },
    ]
    : []

  return (
    <div className="owner-dashboard-content">
      <QuickActions />
      <Card
        as="section"
        className="owner-dashboard-panel owner-panel"
        id="owner-notifications"
      >
        <SectionHeader
          eyebrow="Account updates"
          title="Notifications"
          trailing={
            notificationResult?.data
              ? `${notificationResult.data.unreadCount} unread`
              : notificationResult.status === 'error' ? 'Unavailable' : 'Loading'
          }
        />
        {notificationResult?.status === 'loading' ? (
          <p className="owner-dashboard-empty" role="status">Loading notifications…</p>
        ) : null}
        {notificationResult?.status === 'error' ? (
          <div className="owner-dashboard-empty" role="alert">
            Notifications could not be loaded.{' '}
            <Button size="sm" onClick={() => setRetryCount((count) => count + 1)}>Retry</Button>
          </div>
        ) : null}
        {mutation.retry && (
          <div role="alert">
            Could not mark notifications as read.{' '}
            <Button size="sm" variant="secondary" onClick={mutation.retry}>Retry</Button>
          </div>
        )}
        {notificationResult?.status === 'success' ? (
          notificationResult.data.notifications.length === 0 ? (
            <p className="owner-dashboard-empty" role="status">You have no notifications.</p>
          ) : (
            <>
              {notificationResult.data.unreadCount > 0 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={mutation.busy}
                  onClick={mutation.markAll}
                >
                  Mark all read
                </Button>
              ) : null}
              <div className="owner-notification-list">
                {notificationResult.data.notifications.map((notification) => (
                  <article
                    className={notification.isRead
                      ? 'owner-notification'
                      : 'owner-notification owner-notification--unread'}
                    key={notification.id}
                  >
                    <div>
                      <strong>{notification.title}</strong>
                      <p>{notification.message}</p>
                      <small>{formatDateTime(notification.createdAt)} · {notification.type}</small>
                    </div>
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
                      <span>Read</span>
                    )}
                  </article>
                ))}
              </div>
              {notificationResult.data.pagination.totalPages > 1 ? (
                <div className="owner-notification-pagination">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={notificationResult.data.pagination.page <= 1}
                    onClick={() => setNotificationPage((page) => page - 1)}
                  >
                    Previous
                  </Button>
                  <span>
                    Page {notificationResult.data.pagination.page} of {notificationResult.data.pagination.totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={
                      notificationResult.data.pagination.page
                      >= notificationResult.data.pagination.totalPages
                    }
                    onClick={() => setNotificationPage((page) => page + 1)}
                  >
                    Next
                  </Button>
                </div>
              ) : null}
            </>
          )
        ) : null}
      </Card>
      <DashboardFilters
        filters={filters}
        gyms={gyms}
        onChange={updateFilter}
      />

      {loadStatus === 'loading' ? (
        <p className="owner-dashboard-state" role="status" aria-live="polite">
          Loading dashboard overview…
        </p>
      ) : null}

      {loadStatus === 'error' ? (
        <div className="owner-dashboard-state owner-dashboard-state--error" role="alert">
          <p>{getDashboardErrorMessage(loadError)}</p>
          {!dateRangeError ? (
            <Button
              onClick={() => setRetryCount((count) => count + 1)}
              variant="secondary"
            >
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}

      {loadStatus === 'success' && overview ? (
        <>
          {overview.gyms.length === 0 ? (
            <p className="owner-dashboard-state" role="status">
              No gyms are currently associated with this owner account.
            </p>
          ) : null}

          <section
            aria-label="Gym overview statistics"
            className="owner-statistics-grid"
            id="overview-stats"
          >
            {statistics.map((statistic) => (
              <StatisticCard key={statistic.label} statistic={statistic} />
            ))}
          </section>

          <div className="owner-dashboard-grid owner-dashboard-grid--revenue">
            <RevenueOverview overview={overview} />
            <MembershipOverview summary={overview.summary} />
          </div>

          <RecentMembers
            members={overview.recentMembers}
            showGym={overview.scope.gymId === null && overview.gyms.length > 1}
          />

          <div className="owner-dashboard-grid owner-dashboard-grid--activity">
            <RecentAttendance
              attendance={overview.recentAttendance}
              showGym={overview.scope.gymId === null && overview.gyms.length > 1}
            />
            <Card
              as="section"
              className="owner-dashboard-panel owner-panel owner-activity-panel"
              id="recent-activity"
            >
              <SectionHeader
                eyebrow="Latest Updates"
                title="Recent Activity"
                trailing={
                  <a className="owner-section-link" href="#recent-transactions">
                    View payments <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                }
              />
              {overview.recentActivity.length === 0 ? (
                <p className="owner-dashboard-empty" role="status">
                  No recent activity is available.
                </p>
              ) : (
                <ActivityList
                  items={overview.recentActivity.map((item) => ({
                    ...item,
                    time: formatDateTime(item.occurredAt),
                  }))}
                />
              )}
            </Card>
          </div>

          <RecentPayments
            payments={overview.recentPayments}
            showGym={overview.scope.gymId === null && overview.gyms.length > 1}
          />
          <p className="owner-dashboard-footnote">
            Overview data · {overview.scope.name} · UTC reporting period
          </p>
        </>
      ) : null}
    </div>
  )
}

export default OwnerDashboardPage
