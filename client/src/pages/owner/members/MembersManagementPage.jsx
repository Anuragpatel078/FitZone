import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Eye,
  LoaderCircle,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { Button, Card, StatusBadge } from '../../../components/ui'
import {
  getMemberDetails,
  getMembers,
  updateMemberProfile,
} from '../../../services/members.service'
import { getMemberProfileErrorMessage } from '../../../services/membersApiContract'
import { resolveMediaUrl } from '../../../services/mediaUrl'
import './MembersManagementPage.css'

const PAGE_SIZE = 20
const MEMBERSHIP_STATUS_OPTIONS = [
  ['all', 'All membership statuses'],
  ['active', 'Active'],
  ['pending', 'Pending'],
  ['upcoming', 'Upcoming'],
  ['expired', 'Expired'],
  ['cancelled', 'Cancelled'],
]
const ACCOUNT_STATUS_OPTIONS = [
  ['all', 'All account statuses'],
  ['active', 'Active accounts'],
  ['inactive', 'Inactive accounts'],
]

const getErrorMessage = (error) =>
  error?.message || 'Unable to load members. Please try again.'

const getInitials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  || '?'

const formatDate = (value) => {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

const formatTime = (value) => {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const formatAmount = (amount, currency) => {
  if (typeof amount !== 'number' || !currency) {
    return '—'
  }

  return `${currency} ${amount.toLocaleString('en-IN')}`
}

const getStatusTone = (status) => {
  switch (status?.toLowerCase()) {
    case 'active':
    case 'completed':
    case 'paid':
      return 'success'
    case 'expired':
    case 'failed':
    case 'refunded':
      return 'error'
    case 'pending':
      return 'primary'
    default:
      return 'neutral'
  }
}

function MemberAvatar({ member, size = 'regular' }) {
  const [failedImageUrl, setFailedImageUrl] = useState('')
  const imageFailed = Boolean(member.profileImage)
    && failedImageUrl === member.profileImage

  return (
    <span
      aria-hidden="true"
      className={`owner-members-avatar owner-members-avatar--${size}`}
    >
      {member.profileImage && !imageFailed ? (
        <img
          alt=""
          onError={() => setFailedImageUrl(member.profileImage)}
          src={resolveMediaUrl(member.profileImage)}
        />
      ) : (
        getInitials(member.name)
      )}
    </span>
  )
}

function Status({ label, tone }) {
  return (
    <StatusBadge className="owner-members-status" tone={tone}>
      {label}
    </StatusBadge>
  )
}

function LoadingState({ label = 'Loading members...' }) {
  return (
    <div
      aria-live="polite"
      className="owner-members-feedback"
      role="status"
    >
      <LoaderCircle aria-hidden="true" className="owner-members-spinner" size={22} />
      <span>{label}</span>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="owner-members-feedback owner-members-feedback--error" role="alert">
      <CircleAlert aria-hidden="true" size={22} />
      <p>{message}</p>
      <Button onClick={onRetry} size="sm" variant="secondary">
        <RefreshCw aria-hidden="true" size={15} />
        Retry
      </Button>
    </div>
  )
}

function MembersTable({ members, selectedMemberId, onSelectMember }) {
  return (
    <div className="owner-members-table-scroll">
      <table className="owner-members-table">
        <caption className="sr-only">
          Gym members and their membership and account statuses
        </caption>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Member</th>
            <th scope="col">Email</th>
            <th scope="col">Phone</th>
            <th scope="col">Plan</th>
            <th scope="col">Joined</th>
            <th scope="col">Expiry</th>
            <th scope="col">Membership</th>
            <th scope="col">Account</th>
            <th className="owner-members-table__actions-heading" scope="col">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr
              className={selectedMemberId === member.id
                ? 'owner-members-table__row--selected'
                : undefined}
              key={member.id}
            >
              <td>
                <span className="owner-members-id" title={member.id}>
                  {member.id.slice(0, 8).toUpperCase()}
                </span>
              </td>
              <td>
                <span className="owner-members-table__identity">
                  <MemberAvatar member={member} size="small" />
                  <span>{member.name}</span>
                </span>
              </td>
              <td className="owner-members-table__contact">{member.email}</td>
              <td>{member.phone || '—'}</td>
              <td>{member.membership.plan?.name || 'Not available'}</td>
              <td>{formatDate(member.membership.startDate)}</td>
              <td>{formatDate(member.membership.endDate)}</td>
              <td>
                <Status
                  label={member.membership.status}
                  tone={getStatusTone(member.membership.status)}
                />
              </td>
              <td>
                <Status
                  label={member.isActive ? 'Active' : 'Inactive'}
                  tone={member.isActive ? 'success' : 'error'}
                />
              </td>
              <td className="owner-members-table__action">
                <Button
                  aria-label={`View details for ${member.name}`}
                  onClick={() => onSelectMember(member.id)}
                  size="sm"
                  variant="secondary"
                >
                  <Eye aria-hidden="true" size={15} />
                  Details
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MemberCards({ members, selectedMemberId, onSelectMember }) {
  return (
    <div className="owner-members-cards">
      {members.map((member) => (
        <article
          className={`owner-members-card${selectedMemberId === member.id
            ? ' owner-members-card--selected'
            : ''}`}
          key={member.id}
        >
          <div className="owner-members-card__header">
            <MemberAvatar member={member} />
            <div className="owner-members-card__identity">
              <h3>{member.name}</h3>
              <span className="owner-members-id" title={member.id}>
                ID {member.id.slice(0, 8).toUpperCase()}
              </span>
            </div>
          </div>
          <div className="owner-members-card__contact">
            <span><Mail aria-hidden="true" size={15} />{member.email}</span>
            <span><Phone aria-hidden="true" size={15} />{member.phone || 'Phone not provided'}</span>
          </div>
          <dl className="owner-members-card__membership">
            <div>
              <dt>Plan</dt>
              <dd>{member.membership.plan?.name || 'Not available'}</dd>
            </div>
            <div>
              <dt>Joined</dt>
              <dd>{formatDate(member.membership.startDate)}</dd>
            </div>
            <div>
              <dt>Expiry</dt>
              <dd>{formatDate(member.membership.endDate)}</dd>
            </div>
          </dl>
          <div className="owner-members-card__statuses">
            <Status
              label={`Membership ${member.membership.status}`}
              tone={getStatusTone(member.membership.status)}
            />
            <Status
              label={`Account ${member.isActive ? 'active' : 'inactive'}`}
              tone={member.isActive ? 'success' : 'error'}
            />
          </div>
          <Button
            aria-label={`View details for ${member.name}`}
            className="owner-members-card__button"
            onClick={() => onSelectMember(member.id)}
            size="sm"
            variant="secondary"
          >
            <Eye aria-hidden="true" size={15} />
            View details
          </Button>
        </article>
      ))}
    </div>
  )
}

function EmptyState({ hasFilters, onClearFilters }) {
  return (
    <div className="owner-members-empty">
      <span className="owner-members-empty__icon" aria-hidden="true">
        <Search size={22} />
      </span>
      <h2>{hasFilters ? 'No matching members' : 'No members yet'}</h2>
      <p>
        {hasFilters
          ? 'Try another search or clear the selected filters.'
          : 'Members associated with your gym will appear here.'}
      </p>
      {hasFilters ? (
        <Button onClick={onClearFilters} size="sm" variant="secondary">
          Clear search and filters
        </Button>
      ) : null}
    </div>
  )
}

function Pagination({ pagination, onPageChange, isLoading }) {
  if (!pagination) {
    return null
  }

  const currentPage = pagination.page
  const firstPage = Math.max(1, Math.min(currentPage - 2, pagination.totalPages - 4))
  const lastPage = Math.min(pagination.totalPages, firstPage + 4)
  const pages = Array.from(
    { length: lastPage - firstPage + 1 },
    (_, index) => firstPage + index,
  )
  const firstResult = (currentPage - 1) * pagination.limit + 1
  const lastResult = Math.min(currentPage * pagination.limit, pagination.total)

  return (
    <nav
      aria-label="Members pages"
      className="owner-members-pagination"
    >
      <p aria-live="polite">
        Showing {firstResult}–{lastResult} of {pagination.total} members
      </p>
      <div className="owner-members-pagination__controls">
        <Button
          aria-label="Previous page"
          disabled={isLoading || currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          <span className="owner-members-pagination__button-label">Previous</span>
        </Button>
        {pages.map((page) => (
          <button
            aria-current={page === currentPage ? 'page' : undefined}
            className={`owner-members-pagination__page${page === currentPage
              ? ' owner-members-pagination__page--current'
              : ''}`}
            disabled={isLoading}
            key={page}
            onClick={() => onPageChange(page)}
            type="button"
          >
            {page}
          </button>
        ))}
        <Button
          aria-label="Next page"
          disabled={isLoading || currentPage >= pagination.totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          size="sm"
          variant="secondary"
        >
          <span className="owner-members-pagination__button-label">Next</span>
          <ChevronRight aria-hidden="true" size={16} />
        </Button>
      </div>
    </nav>
  )
}

function HistoryTable({ title, emptyMessage, children, className = '' }) {
  return (
    <section className={`owner-members-history ${className}`.trim()}>
      <h3>{title}</h3>
      {children}
      {!children ? (
        <p className="owner-members-history__empty">{emptyMessage}</p>
      ) : null}
    </section>
  )
}

function MemberDetails({ details, onClose, onProfileUpdated }) {
  const { member, memberships, paymentHistory, attendanceHistory } = details
  const latestMembership = memberships[0]
  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState(member.name)
  const [phone, setPhone] = useState(member.phone || '')
  const [isSaving, setIsSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')

  const startEditing = () => {
    setName(member.name)
    setPhone(member.phone || '')
    setProfileError('')
    setProfileSuccess('')
    setIsEditing(true)
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')

    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()

    if (!trimmedName || trimmedName.length > 100) {
      setProfileError('Enter a name between 1 and 100 characters.')
      return
    }

    if (trimmedPhone.length > 20) {
      setProfileError('Phone number must be 20 characters or fewer.')
      return
    }

    setIsSaving(true)

    try {
      const updatedMember = await updateMemberProfile(member.id, {
        name: trimmedName,
        phone: trimmedPhone || null,
      })
      onProfileUpdated(updatedMember)
      setIsEditing(false)
      setProfileSuccess('Member profile saved.')
    } catch (error) {
      setProfileError(getMemberProfileErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="owner-members-detail">
      <header className="owner-members-detail__header">
        <div className="owner-members-detail__member">
          <MemberAvatar member={member} size="large" />
          <div>
            <span className="owner-members-eyebrow">Member profile</span>
            <h2>{member.name}</h2>
            <p>{member.email}{member.phone ? ` · ${member.phone}` : ''}</p>
          </div>
        </div>
        <Button
          aria-label="Close member details"
          onClick={onClose}
          size="sm"
          variant="secondary"
        >
          <X aria-hidden="true" size={16} />
          Close
        </Button>
      </header>

      <div className="owner-members-detail__grid">
        <Card className="owner-members-detail-card">
          <div className="owner-members-detail-card__heading">
            <h3>Personal information</h3>
            {!isEditing ? (
              <Button onClick={startEditing} size="sm" variant="secondary">
                <Pencil aria-hidden="true" size={14} />
                Edit profile
              </Button>
            ) : null}
          </div>
          {isEditing ? (
            <form className="owner-members-profile-form" onSubmit={saveProfile}>
              <label>
                <span>Name</span>
                <input
                  autoComplete="name"
                  maxLength={100}
                  onChange={(event) => {
                    setName(event.target.value)
                    setProfileError('')
                  }}
                  required
                  value={name}
                />
              </label>
              <label>
                <span>Phone</span>
                <input
                  autoComplete="tel"
                  maxLength={20}
                  onChange={(event) => {
                    setPhone(event.target.value)
                    setProfileError('')
                  }}
                  type="tel"
                  value={phone}
                />
              </label>
              {profileError ? (
                <p className="owner-members-inline-error" role="alert">
                  {profileError}
                </p>
              ) : null}
              <div className="owner-members-profile-form__actions">
                <Button disabled={isSaving} onClick={() => setIsEditing(false)} size="sm" variant="secondary">
                  Cancel
                </Button>
                <Button disabled={isSaving} size="sm" type="submit">
                  {isSaving ? (
                    <LoaderCircle aria-hidden="true" className="owner-members-spinner" size={15} />
                  ) : (
                    <Check aria-hidden="true" size={15} />
                  )}
                  {isSaving ? 'Saving' : 'Save profile'}
                </Button>
              </div>
            </form>
          ) : (
            <dl className="owner-members-detail-list">
              <div>
                <dt>Email</dt>
                <dd>{member.email}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{member.phone || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Email verification</dt>
                <dd>{member.emailVerified ? 'Verified' : 'Not verified'}</dd>
              </div>
              <div>
                <dt>Account status</dt>
                <dd>
                  <Status
                    label={member.isActive ? 'Active' : 'Inactive'}
                    tone={member.isActive ? 'success' : 'error'}
                  />
                </dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>{formatDate(member.createdAt)}</dd>
              </div>
            </dl>
          )}
          {profileSuccess ? (
            <p className="owner-members-inline-success" role="status">
              {profileSuccess}
            </p>
          ) : null}
        </Card>

        <Card className="owner-members-detail-card">
          <span className="owner-members-eyebrow">Membership information</span>
          {latestMembership ? (
            <>
              <div className="owner-members-latest-plan">
                <div>
                  <span>Latest plan</span>
                  <strong>{latestMembership.plan?.name || 'Not available'}</strong>
                </div>
                <Status
                  label={latestMembership.status}
                  tone={getStatusTone(latestMembership.status)}
                />
              </div>
              <dl className="owner-members-detail-list">
                <div>
                  <dt>Joining date</dt>
                  <dd>{formatDate(latestMembership.startDate)}</dd>
                </div>
                <div>
                  <dt>Expiry date</dt>
                  <dd>{formatDate(latestMembership.endDate)}</dd>
                </div>
                {latestMembership.plan?.duration ? (
                  <div>
                    <dt>Plan duration</dt>
                    <dd>{latestMembership.plan.duration} days</dd>
                  </div>
                ) : null}
              </dl>
            </>
          ) : (
            <p className="owner-members-history__empty">
              No membership records are available.
            </p>
          )}
        </Card>

        <Card className="owner-members-detail-card owner-members-account-note">
          <span className="owner-members-eyebrow">Account security</span>
          <p>
            Account status is read-only here. Membership status is shown
            separately and is not changed from this page.
          </p>
        </Card>
      </div>

      {memberships.length > 1 ? (
        <HistoryTable
          className="owner-members-detail-history"
          emptyMessage=""
          title="Membership history"
        >
          <div className="owner-members-history__scroll">
            <table className="owner-members-history-table">
              <thead>
                <tr>
                  <th scope="col">Plan</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Expiry</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {memberships.map((membership) => (
                  <tr key={membership.id}>
                    <td>{membership.plan?.name || 'Not available'}</td>
                    <td>{formatDate(membership.startDate)}</td>
                    <td>{formatDate(membership.endDate)}</td>
                    <td>
                      <Status
                        label={membership.status}
                        tone={getStatusTone(membership.status)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </HistoryTable>
      ) : null}

      <div className="owner-members-detail__history-grid">
        <HistoryTable
          emptyMessage="No payment records are available."
          title="Membership payment history"
        >
          {paymentHistory.length > 0 ? (
            <div className="owner-members-history__scroll">
              <table className="owner-members-history-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentHistory.map((payment) => (
                    <tr key={payment.id}>
                      <td>{formatDate(payment.date)}</td>
                      <td>{payment.planName || 'Not available'}</td>
                      <td>{formatAmount(payment.amount, payment.currency)}</td>
                      <td>
                        <Status
                          label={payment.status}
                          tone={getStatusTone(payment.status)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </HistoryTable>

        <HistoryTable
          emptyMessage="No attendance records are available."
          title="Attendance history"
        >
          {attendanceHistory.length > 0 ? (
            <div className="owner-members-history__scroll">
              <table className="owner-members-history-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Check-in</th>
                    <th scope="col">Check-out</th>
                    <th scope="col">Method</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceHistory.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDate(entry.attendanceDate)}</td>
                      <td>{formatTime(entry.checkIn)}</td>
                      <td>{formatTime(entry.checkOut)}</td>
                      <td>{entry.method || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </HistoryTable>
      </div>
    </div>
  )
}

function MembersManagementPage() {
  const [listRequest, setListRequest] = useState(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [membershipStatus, setMembershipStatus] = useState('all')
  const [accountStatus, setAccountStatus] = useState('all')
  const [retryCount, setRetryCount] = useState(0)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [detailsRequest, setDetailsRequest] = useState(null)
  const [detailsRetryCount, setDetailsRetryCount] = useState(0)
  const detailPanelRef = useRef(null)
  const listRequestKey = JSON.stringify({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch,
    membershipStatus,
    accountStatus,
    retryCount,
  })
  const hasCurrentListRequest = listRequest?.key === listRequestKey
  const isLoading = !hasCurrentListRequest
    || listRequest.status === 'loading'
  const loadError = hasCurrentListRequest && listRequest.status === 'error'
    ? listRequest.error
    : ''
  const members = hasCurrentListRequest && listRequest.status === 'success'
    ? listRequest.members
    : []
  const pagination = hasCurrentListRequest && listRequest.status === 'success'
    ? listRequest.pagination
    : null
  const detailsRequestKey = selectedMemberId
    ? `${selectedMemberId}:${detailsRetryCount}`
    : ''
  const hasCurrentDetailsRequest = detailsRequest?.key === detailsRequestKey
  const isDetailsLoading = Boolean(selectedMemberId)
    && (!hasCurrentDetailsRequest || detailsRequest.status === 'loading')
  const detailsError = hasCurrentDetailsRequest
    && detailsRequest.status === 'error'
    ? detailsRequest.error
    : ''
  const memberDetails = hasCurrentDetailsRequest
    && detailsRequest.status === 'success'
    ? detailsRequest.details
    : null

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    const requestKey = listRequestKey

    getMembers(
      {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        membershipStatus,
        accountStatus,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }

        const lastAvailablePage = Math.max(result.pagination.totalPages, 1)

        if (page > lastAvailablePage) {
          setPage(lastAvailablePage)
          return
        }

        setListRequest({
          key: requestKey,
          status: 'success',
          members: result.members,
          pagination: result.pagination,
        })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListRequest({
            key: requestKey,
            status: 'error',
            error: getErrorMessage(error),
          })
        }
      })

    return () => controller.abort()
  }, [
    page,
    debouncedSearch,
    membershipStatus,
    accountStatus,
    retryCount,
    listRequestKey,
  ])

  useEffect(() => {
    if (!selectedMemberId) {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = detailsRequestKey

    getMemberDetails(selectedMemberId, { signal: controller.signal })
      .then((details) => {
        if (!controller.signal.aborted) {
          setDetailsRequest({
            key: requestKey,
            status: 'success',
            details,
          })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDetailsRequest({
            key: requestKey,
            status: 'error',
            error: getErrorMessage(error),
          })
        }
      })

    return () => controller.abort()
  }, [selectedMemberId, detailsRetryCount, detailsRequestKey])

  useEffect(() => {
    if (selectedMemberId) {
      detailPanelRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [selectedMemberId])

  const hasFilters = Boolean(
    search.trim()
    || debouncedSearch
    || membershipStatus !== 'all'
    || accountStatus !== 'all',
  )
  const isSearchPending = search.trim() !== debouncedSearch

  const selectFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setMembershipStatus('all')
    setAccountStatus('all')
    setPage(1)
  }

  const openMemberDetails = (memberId) => {
    setSelectedMemberId(memberId)
    setDetailsRetryCount((count) => count + 1)
  }

  const handleProfileUpdated = (updatedMember) => {
    setDetailsRequest((current) => (
      current?.status === 'success'
        ? {
            ...current,
            details: { ...current.details, member: updatedMember },
          }
        : current
    ))
    setRetryCount((count) => count + 1)
  }

  const totalMembers = pagination?.total

  return (
    <div className="owner-dashboard-content owner-members-page">
      <header className="owner-members-page__header">
        <div className="owner-members-page__heading">
          <span className="owner-members-eyebrow">Member operations</span>
          <h1>Members Management</h1>
          <p>Manage all gym members from one place.</p>
        </div>
        <div
          aria-live="polite"
          className="owner-members-count"
          aria-label={totalMembers === undefined
            ? 'Loading member count'
            : `${totalMembers} members in current results`}
        >
          <strong>{totalMembers === undefined ? '—' : totalMembers}</strong>
          <span>Members in current results</span>
        </div>
      </header>

      <Card as="section" className="owner-members-directory">
        <div className="owner-members-directory__heading">
          <div>
            <span className="owner-members-eyebrow">Member directory</span>
            <h2>Gym members</h2>
          </div>
          {isSearchPending ? (
            <span className="owner-members-search-pending" role="status">
              Updating search…
            </span>
          ) : null}
        </div>

        <div className="owner-members-filters">
          <label className="owner-members-search">
            <span>Search members</span>
            <span className="owner-members-search__control">
              <Search aria-hidden="true" size={18} />
              <input
                aria-label="Search members by name, email or phone"
                maxLength={100}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email or phone..."
                type="search"
                value={search}
              />
            </span>
          </label>
          <label>
            <span>Membership status</span>
            <select
              onChange={selectFilter(setMembershipStatus)}
              value={membershipStatus}
            >
              {MEMBERSHIP_STATUS_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Account status</span>
            <select
              onChange={selectFilter(setAccountStatus)}
              value={accountStatus}
            >
              {ACCOUNT_STATUS_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>

        {loadError ? (
          <ErrorState
            message={loadError}
            onRetry={() => setRetryCount((count) => count + 1)}
          />
        ) : isLoading ? (
          <LoadingState label="Loading members..." />
        ) : members.length === 0 ? (
          <EmptyState hasFilters={hasFilters} onClearFilters={clearFilters} />
        ) : (
          <>
            <div aria-busy={isLoading || isSearchPending}>
              <MembersTable
                members={members}
                onSelectMember={openMemberDetails}
                selectedMemberId={selectedMemberId}
              />
              <MemberCards
                members={members}
                onSelectMember={openMemberDetails}
                selectedMemberId={selectedMemberId}
              />
            </div>
            {pagination ? (
              <Pagination
                isLoading={isLoading}
                onPageChange={setPage}
                pagination={pagination}
              />
            ) : null}
          </>
        )}
      </Card>

      {selectedMemberId ? (
        <Card
          as="section"
          className="owner-members-detail-panel"
          id="member-details-panel"
          ref={detailPanelRef}
        >
          {isDetailsLoading || detailsError ? (
            <div className="owner-members-detail-state">
              <Button
                aria-label="Close member details"
                onClick={() => setSelectedMemberId('')}
                size="sm"
                variant="secondary"
              >
                <X aria-hidden="true" size={16} />
                Close
              </Button>
              {isDetailsLoading ? (
                <LoadingState label="Loading member details..." />
              ) : (
                <ErrorState
                  message={detailsError}
                  onRetry={() => setDetailsRetryCount((count) => count + 1)}
                />
              )}
            </div>
          ) : memberDetails ? (
            <MemberDetails
              details={memberDetails}
              key={selectedMemberId}
              onClose={() => {
                setSelectedMemberId('')
              }}
              onProfileUpdated={handleProfileUpdated}
            />
          ) : null}
        </Card>
      ) : null}
    </div>
  )
}

export default MembersManagementPage
