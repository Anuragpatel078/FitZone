import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Eye,
  LoaderCircle,
  Mail,
  Phone,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, StatusBadge } from '../../../components/ui'
import { getMembershipDetails, getMemberships } from '../../../services/memberships.service'
import { getMembershipErrorMessage } from '../../../services/membershipsApiContract'
import { ROUTES } from '../../../routes/routeConfig'
import './MembershipManagementPage.css'

const PAGE_SIZE = 20
const MEMBERSHIP_STATUS_OPTIONS = [
  ['all', 'All statuses'],
  ['active', 'Active'],
  ['pending', 'Pending'],
  ['upcoming', 'Upcoming'],
  ['expired', 'Expired'],
  ['cancelled', 'Cancelled'],
]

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

const formatAmount = (amount, currency) => {
  if (typeof amount !== 'number' || !currency) {
    return '—'
  }

  return `${currency} ${amount.toLocaleString('en-IN')}`
}

const formatNumber = (amount) =>
  typeof amount === 'number' && Number.isFinite(amount)
    ? amount.toLocaleString('en-IN')
    : '—'

const getStatusTone = (status) => {
  switch (status?.toLowerCase()) {
    case 'active':
    case 'completed':
      return 'success'
    case 'expired':
    case 'cancelled':
    case 'failed':
    case 'refunded':
      return 'error'
    case 'pending':
      return 'primary'
    default:
      return 'neutral'
  }
}

function Status({ label, tone }) {
  return (
    <StatusBadge className="owner-membership-status" tone={tone}>
      {label}
    </StatusBadge>
  )
}

function LoadingState({ label = 'Loading memberships...' }) {
  return (
    <div aria-live="polite" className="owner-membership-feedback" role="status">
      <LoaderCircle
        aria-hidden="true"
        className="owner-membership-spinner"
        size={22}
      />
      <span>{label}</span>
    </div>
  )
}

function ErrorState({
  error,
  scope = 'list',
  onRetry,
}) {
  const statusCode = error?.statusCode
  const message = getMembershipErrorMessage(error, scope)

  return (
    <div
      className="owner-membership-feedback owner-membership-feedback--error"
      role="alert"
    >
      <CircleAlert aria-hidden="true" size={22} />
      <p>{message}</p>
      {statusCode === 401 ? (
        <a className="button button--secondary button--sm" href={ROUTES.login}>
          Sign in
        </a>
      ) : null}
      {statusCode === 403 ? (
        <Link
          className="button button--secondary button--sm"
          to={ROUTES.accessDenied}
        >
          Access information
        </Link>
      ) : null}
      {statusCode !== 401
        && statusCode !== 403
        && statusCode !== 404
        && statusCode !== 501 ? (
          <Button onClick={onRetry} size="sm" variant="secondary">
            <RefreshCw aria-hidden="true" size={15} />
            Retry
          </Button>
        ) : null}
    </div>
  )
}

function MembershipAvatar({ name }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?'

  return (
    <span aria-hidden="true" className="owner-membership-avatar">
      {initials}
    </span>
  )
}

function MembershipTable({ memberships, selectedMembershipId, onSelect }) {
  return (
    <div className="owner-membership-table-scroll">
      <table className="owner-membership-table">
        <caption className="sr-only">
          Membership subscriptions and their available payment summaries
        </caption>
        <thead>
          <tr>
            <th scope="col">Sub ID</th>
            <th scope="col">Member</th>
            <th scope="col">Email</th>
            <th scope="col">Plan</th>
            <th scope="col">Payment created</th>
            <th scope="col">Start</th>
            <th scope="col">Expiry</th>
            <th scope="col">Amount</th>
            <th scope="col">Payment</th>
            <th scope="col">Status</th>
            <th className="owner-membership-table__action-heading" scope="col">
              Details
            </th>
          </tr>
        </thead>
        <tbody>
          {memberships.map(({ membership, member, plan, paymentSummary }) => (
            <tr
              className={selectedMembershipId === membership.id
                ? 'owner-membership-table__row--selected'
                : undefined}
              key={membership.id}
            >
              <td>
                <span className="owner-membership-id" title={membership.id}>
                  {membership.id.slice(0, 8).toUpperCase()}
                </span>
              </td>
              <td>
                <span className="owner-membership-identity">
                  <MembershipAvatar name={member.name} />
                  <span>{member.name}</span>
                </span>
              </td>
              <td className="owner-membership-contact">{member.email}</td>
              <td>{plan?.name || 'Not available'}</td>
              <td>{formatDate(paymentSummary?.createdAt)}</td>
              <td>{formatDate(membership.startDate)}</td>
              <td>{formatDate(membership.endDate)}</td>
              <td>
                {paymentSummary
                  ? formatAmount(paymentSummary.amount, paymentSummary.currency)
                  : '—'}
              </td>
              <td>
                {paymentSummary ? (
                  <Status
                    label={paymentSummary.status}
                    tone={getStatusTone(paymentSummary.status)}
                  />
                ) : '—'}
              </td>
              <td>
                <Status
                  label={membership.status}
                  tone={getStatusTone(membership.status)}
                />
              </td>
              <td className="owner-membership-table__action">
                <Button
                  aria-label={`View membership for ${member.name}`}
                  onClick={() => onSelect(membership.id)}
                  size="sm"
                  variant="secondary"
                >
                  <Eye aria-hidden="true" size={15} />
                  View
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MembershipCards({ memberships, selectedMembershipId, onSelect }) {
  return (
    <div className="owner-membership-cards">
      {memberships.map(({ membership, member, plan, paymentSummary }) => (
        <article className="owner-membership-card" key={membership.id}>
          <header className="owner-membership-card__header">
            <MembershipAvatar name={member.name} />
            <div className="owner-membership-card__identity">
              <h3>{member.name}</h3>
              <span className="owner-membership-id" title={membership.id}>
                ID {membership.id.slice(0, 8).toUpperCase()}
              </span>
            </div>
          </header>
          <div className="owner-membership-card__contact">
            <span><Mail aria-hidden="true" size={15} />{member.email}</span>
            {member.phone ? (
              <span><Phone aria-hidden="true" size={15} />{member.phone}</span>
            ) : null}
          </div>
          <dl className="owner-membership-card__facts">
            <div>
              <dt>Plan</dt>
              <dd>{plan?.name || 'Not available'}</dd>
            </div>
            <div>
              <dt>Payment created</dt>
              <dd>{formatDate(paymentSummary?.createdAt)}</dd>
            </div>
            <div>
              <dt>Start</dt>
              <dd>{formatDate(membership.startDate)}</dd>
            </div>
            <div>
              <dt>Expiry</dt>
              <dd>{formatDate(membership.endDate)}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>
                {paymentSummary
                  ? `${formatAmount(paymentSummary.amount, paymentSummary.currency)} · ${paymentSummary.status}`
                  : 'No payment record'}
              </dd>
            </div>
          </dl>
          <div className="owner-membership-card__footer">
            <Status
              label={membership.status}
              tone={getStatusTone(membership.status)}
            />
            <Button
              aria-label={`View membership for ${member.name}`}
              aria-pressed={selectedMembershipId === membership.id}
              onClick={() => onSelect(membership.id)}
              size="sm"
              variant="secondary"
            >
              <Eye aria-hidden="true" size={15} />
              Details
            </Button>
          </div>
        </article>
      ))}
    </div>
  )
}

function EmptyState({ hasFilters, onClearFilters }) {
  return (
    <div className="owner-membership-empty">
      <span aria-hidden="true" className="owner-membership-empty__icon">
        <Search size={22} />
      </span>
      <h2>{hasFilters ? 'No matching subscriptions' : 'No memberships yet'}</h2>
      <p>
        {hasFilters
          ? 'Try another search or clear the selected filters.'
          : 'Membership records for your gym will appear here when available.'}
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
  if (!pagination || pagination.totalPages < 2) {
    return null
  }

  const currentPage = pagination.page
  const firstPage = Math.max(
    1,
    Math.min(currentPage - 2, pagination.totalPages - 4),
  )
  const lastPage = Math.min(pagination.totalPages, firstPage + 4)
  const pages = Array.from(
    { length: lastPage - firstPage + 1 },
    (_, index) => firstPage + index,
  )
  const firstResult = (currentPage - 1) * pagination.limit + 1
  const lastResult = Math.min(currentPage * pagination.limit, pagination.total)

  return (
    <nav aria-label="Membership pages" className="owner-membership-pagination">
      <p aria-live="polite">
        Showing {firstResult}–{lastResult} of {pagination.total} subscriptions
      </p>
      <div className="owner-membership-pagination__controls">
        <Button
          aria-label="Previous page"
          disabled={isLoading || currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          <span className="owner-membership-pagination__label">Previous</span>
        </Button>
        {pages.map((page) => (
          <button
            aria-current={page === currentPage ? 'page' : undefined}
            className={`owner-membership-pagination__page${page === currentPage
              ? ' owner-membership-pagination__page--current'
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
          <span className="owner-membership-pagination__label">Next</span>
          <ChevronRight aria-hidden="true" size={16} />
        </Button>
      </div>
    </nav>
  )
}

function HistoryPanel({ title, emptyMessage, children }) {
  return (
    <section className="owner-membership-history">
      <h3>{title}</h3>
      {children || (
        <p className="owner-membership-history__empty">{emptyMessage}</p>
      )}
    </section>
  )
}

function MembershipDetails({ details, onClose }) {
  const { membership, member, plan, paymentHistory, invoiceHistory } = details

  return (
    <div className="owner-membership-detail">
      <header className="owner-membership-detail__header">
        <div className="owner-membership-detail__identity">
          <MembershipAvatar name={member.name} />
          <div>
            <span className="owner-membership-eyebrow">Subscription details</span>
            <h2>{member.name}</h2>
            <p>{member.email}{member.phone ? ` · ${member.phone}` : ''}</p>
            <span className="owner-membership-id" title={membership.id}>
              Membership ID {membership.id}
            </span>
          </div>
        </div>
        <div className="owner-membership-detail__actions">
          <Status
            label={membership.status}
            tone={getStatusTone(membership.status)}
          />
          <Button
            aria-label="Close membership details"
            onClick={onClose}
            size="sm"
            variant="secondary"
          >
            <X aria-hidden="true" size={16} />
            Close
          </Button>
        </div>
      </header>

      <div className="owner-membership-detail__grid">
        <Card className="owner-membership-detail-card">
          <h3>Member information</h3>
          <dl className="owner-membership-detail-list">
            <div>
              <dt>Name</dt>
              <dd>{member.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{member.email}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{member.phone || 'Not provided'}</dd>
            </div>
          </dl>
        </Card>

        <Card className="owner-membership-detail-card">
          <h3>Membership information</h3>
          <dl className="owner-membership-detail-list">
            <div>
              <dt>Status</dt>
              <dd>
                <Status
                  label={membership.status}
                  tone={getStatusTone(membership.status)}
                />
              </dd>
            </div>
            <div>
              <dt>Start date</dt>
              <dd>{formatDate(membership.startDate)}</dd>
            </div>
            <div>
              <dt>Expiry date</dt>
              <dd>{formatDate(membership.endDate)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="owner-membership-detail-card">
          <h3>Plan summary</h3>
          {plan ? (
            <>
              <p className="owner-membership-plan-name">{plan.name}</p>
              <dl className="owner-membership-detail-list">
                <div>
                  <dt>Duration</dt>
                  <dd>{plan.duration} days</dd>
                </div>
                <div>
                  <dt>Listed plan price</dt>
                  <dd>{formatNumber(plan.price)}</dd>
                </div>
                <div>
                  <dt>Plan status</dt>
                  <dd>
                    <Status
                      label={plan.isActive ? 'Active' : 'Inactive'}
                      tone={plan.isActive ? 'success' : 'neutral'}
                    />
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="owner-membership-history__empty">
              Plan information is not available for this membership.
            </p>
          )}
        </Card>
      </div>

      <div className="owner-membership-history-grid">
        <HistoryPanel
          emptyMessage="No payment records are available."
          title="Payment history"
        >
          {paymentHistory.length > 0 ? (
            <div className="owner-membership-history__scroll">
              <table className="owner-membership-history-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentHistory.map((payment, index) => (
                    <tr key={`${payment.createdAt}-${index}`}>
                      <td>{formatDate(payment.createdAt)}</td>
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
        </HistoryPanel>

        <HistoryPanel
          emptyMessage="No invoice records are available."
          title="Invoice history"
        >
          {invoiceHistory.length > 0 ? (
            <div className="owner-membership-history__scroll">
              <table className="owner-membership-history-table owner-membership-history-table--invoices">
                <thead>
                  <tr>
                    <th scope="col">Invoice</th>
                    <th scope="col">Issued</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Tax</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceHistory.map((invoice, index) => (
                    <tr key={`${invoice.invoiceNumber}-${index}`}>
                      <td>
                        <Link
                          to={ROUTES.invoiceDetail.replace(
                            ':invoiceNumber',
                            encodeURIComponent(invoice.invoiceNumber),
                          )}
                        >
                          {invoice.invoiceNumber}
                        </Link>
                      </td>
                      <td>{formatDate(invoice.issuedAt)}</td>
                      <td>{formatNumber(invoice.amount)}</td>
                      <td>{formatNumber(invoice.tax)}</td>
                      <td>{formatNumber(invoice.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </HistoryPanel>
      </div>
    </div>
  )
}

function MembershipManagementPage() {
  const [listRequest, setListRequest] = useState(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [membershipStatus, setMembershipStatus] = useState('all')
  const [membershipPlanId, setMembershipPlanId] = useState('all')
  const [retryCount, setRetryCount] = useState(0)
  const [knownPlans, setKnownPlans] = useState([])
  const [selectedMembershipId, setSelectedMembershipId] = useState('')
  const [detailsRequest, setDetailsRequest] = useState(null)
  const [detailsRetryCount, setDetailsRetryCount] = useState(0)
  const detailPanelRef = useRef(null)
  const listRequestKey = JSON.stringify({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch,
    membershipStatus,
    membershipPlanId,
    retryCount,
  })
  const hasCurrentListRequest = listRequest?.key === listRequestKey
  const isLoading = !hasCurrentListRequest
    || listRequest.status === 'loading'
  const loadError = hasCurrentListRequest && listRequest.status === 'error'
    ? listRequest.error
    : null
  const memberships = hasCurrentListRequest && listRequest.status === 'success'
    ? listRequest.memberships
    : []
  const pagination = hasCurrentListRequest && listRequest.status === 'success'
    ? listRequest.pagination
    : null
  const detailsRequestKey = selectedMembershipId
    ? `${selectedMembershipId}:${detailsRetryCount}`
    : ''
  const hasCurrentDetailsRequest = detailsRequest?.key === detailsRequestKey
  const isDetailsLoading = Boolean(selectedMembershipId)
    && (!hasCurrentDetailsRequest || detailsRequest.status === 'loading')
  const detailsError = hasCurrentDetailsRequest
    && detailsRequest.status === 'error'
    ? detailsRequest.error
    : null
  const membershipDetails = hasCurrentDetailsRequest
    && detailsRequest.status === 'success'
    ? detailsRequest.details
    : null
  const isSearchPending = search.trim() !== debouncedSearch
  const hasFilters = Boolean(
    search.trim()
    || debouncedSearch
    || membershipStatus !== 'all'
    || membershipPlanId !== 'all',
  )
  const totalMemberships = pagination?.total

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

    getMemberships(
      {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        membershipStatus,
        membershipPlanId,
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

        setKnownPlans((currentPlans) => {
          const plansById = new Map(
            currentPlans.map((plan) => [plan.id, plan]),
          )

          result.memberships.forEach(({ plan }) => {
            if (plan) {
              plansById.set(plan.id, plan)
            }
          })

          return Array.from(plansById.values())
        })
        setListRequest({
          key: requestKey,
          status: 'success',
          memberships: result.memberships,
          pagination: result.pagination,
        })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListRequest({
            key: requestKey,
            status: 'error',
            error,
          })
        }
      })

    return () => controller.abort()
  }, [
    page,
    debouncedSearch,
    membershipStatus,
    membershipPlanId,
    retryCount,
    listRequestKey,
  ])

  useEffect(() => {
    if (!selectedMembershipId) {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = detailsRequestKey

    getMembershipDetails(selectedMembershipId, { signal: controller.signal })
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
            error,
          })
        }
      })

    return () => controller.abort()
  }, [selectedMembershipId, detailsRetryCount, detailsRequestKey])

  useEffect(() => {
    if (selectedMembershipId) {
      detailPanelRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [selectedMembershipId])

  const selectFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setMembershipStatus('all')
    setMembershipPlanId('all')
    setPage(1)
  }

  const openMembershipDetails = (id) => {
    setSelectedMembershipId(id)
    setDetailsRetryCount((count) => count + 1)
  }

  const closeMembershipDetails = () => {
    setSelectedMembershipId('')
    setDetailsRequest(null)
  }

  const plans = knownPlans.slice().sort((first, second) =>
    first.name.localeCompare(second.name)
  )

  return (
    <div className="owner-dashboard-content owner-membership-page">
      <header className="owner-membership-page__header">
        <div className="owner-membership-page__heading">
          <span className="owner-membership-eyebrow">Subscription engine</span>
          <h1>Membership Management</h1>
          <p>Review member subscriptions and their available payment records.</p>
        </div>
        <div
          aria-label={totalMemberships === undefined
            ? 'Loading membership count'
            : `${totalMemberships} memberships in current results`}
          aria-live="polite"
          className="owner-membership-count"
        >
          <strong>{totalMemberships ?? '—'}</strong>
          <span>Subscriptions in results</span>
        </div>
      </header>

      <Card as="section" className="owner-membership-ledger">
        <div className="owner-membership-ledger__heading">
          <div>
            <span className="owner-membership-eyebrow">Subscription ledger</span>
            <h2>Member Subscriptions</h2>
          </div>
          {isSearchPending ? (
            <span className="owner-membership-search-pending" role="status">
              Updating search…
            </span>
          ) : null}
        </div>

        <div className="owner-membership-filters">
          <label className="owner-membership-search">
            <span>Search members</span>
            <span className="owner-membership-search__control">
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
            <span>Membership plan</span>
            <select
              onChange={selectFilter(setMembershipPlanId)}
              value={membershipPlanId}
            >
              <option value="all">All plans</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>{plan.name}</option>
              ))}
            </select>
            <small>
              Plan options are sourced from membership records already loaded.
            </small>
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
        </div>

        {loadError ? (
          <ErrorState
            error={loadError}
            onRetry={() => setRetryCount((count) => count + 1)}
          />
        ) : isLoading ? (
          <LoadingState />
        ) : memberships.length === 0 ? (
          <EmptyState hasFilters={hasFilters} onClearFilters={clearFilters} />
        ) : (
          <>
            <div aria-busy={isLoading || isSearchPending}>
              <MembershipTable
                memberships={memberships}
                onSelect={openMembershipDetails}
                selectedMembershipId={selectedMembershipId}
              />
              <MembershipCards
                memberships={memberships}
                onSelect={openMembershipDetails}
                selectedMembershipId={selectedMembershipId}
              />
            </div>
            <Pagination
              isLoading={isLoading}
              onPageChange={setPage}
              pagination={pagination}
            />
          </>
        )}
      </Card>

      {selectedMembershipId ? (
        <Card
          as="section"
          className="owner-membership-detail-panel"
          ref={detailPanelRef}
        >
          {isDetailsLoading || detailsError ? (
            <div className="owner-membership-detail-state">
              <Button
                aria-label="Close membership details"
                onClick={closeMembershipDetails}
                size="sm"
                variant="secondary"
              >
                <X aria-hidden="true" size={16} />
                Close
              </Button>
              {isDetailsLoading ? (
                <LoadingState label="Loading membership details..." />
              ) : (
                <ErrorState
                  error={detailsError}
                  onRetry={() => setDetailsRetryCount((count) => count + 1)}
                  scope="detail"
                />
              )}
            </div>
          ) : membershipDetails ? (
            <MembershipDetails
              details={membershipDetails}
              key={selectedMembershipId}
              onClose={closeMembershipDetails}
            />
          ) : null}
        </Card>
      ) : null}

      <p className="owner-membership-page__disclaimer">
        Membership and payment records are read-only here. No plan, renewal,
        payment, or membership-status changes are available.
      </p>
    </div>
  )
}

export default MembershipManagementPage
