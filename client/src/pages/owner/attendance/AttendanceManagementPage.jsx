import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  LoaderCircle,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, StatusBadge } from '../../../components/ui'
import { getMembers } from '../../../services/members.service'
import {
  checkOutAttendance,
  createManualCheckIn,
  getAttendance,
  getAttendanceDetails,
  getAttendanceGyms,
  getAttendanceSummary,
} from '../../../services/attendance.service'
import { getAttendanceErrorMessage } from '../../../services/attendanceApiContract'
import { ROUTES } from '../../../routes/routeConfig'
import useModalAccessibility from '../../../hooks/useModalAccessibility'
import './AttendanceManagementPage.css'

const PAGE_SIZE = 20
const MEMBER_PAGE_SIZE = 100

const getUtcDate = () => new Date().toISOString().slice(0, 10)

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
    timeZone: 'UTC',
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
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date)
}

const formatDuration = (checkIn, checkOut) => {
  if (!checkOut) {
    return 'In progress'
  }

  const minutes = Math.floor(
    (Date.parse(checkOut) - Date.parse(checkIn)) / 60000,
  )

  if (!Number.isFinite(minutes) || minutes < 0) {
    return '—'
  }

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  return hours > 0
    ? `${hours}h ${remainingMinutes}m`
    : `${remainingMinutes}m`
}

const isValidDate = (value) => {
  if (!value) {
    return false
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === value
}

const getDateRangeError = (startDate, endDate) => {
  if (!startDate && !endDate) {
    return ''
  }

  if (!startDate || !endDate) {
    return 'Choose both a start date and an end date, or clear both dates.'
  }

  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return 'Choose valid calendar dates.'
  }

  if (startDate > endDate) {
    return 'The start date must be on or before the end date.'
  }

  const days = (
    Date.parse(`${endDate}T00:00:00.000Z`)
    - Date.parse(`${startDate}T00:00:00.000Z`)
  ) / 86400000 + 1

  return days > 366 ? 'Choose a date range of 366 days or fewer.' : ''
}

function LoadingState({ label = 'Loading attendance…' }) {
  return (
    <div
      aria-live="polite"
      className="owner-attendance-state"
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="owner-attendance-spinner"
        size={22}
      />
      <span>{label}</span>
    </div>
  )
}

function RequestError({ error, scope = 'list', onRetry }) {
  const message = getAttendanceErrorMessage(error, scope)
  const isAuthorizationError = error?.statusCode === 401
    || error?.statusCode === 403

  return (
    <div className="owner-attendance-state owner-attendance-state--error" role="alert">
      <AlertCircle aria-hidden="true" size={23} />
      <p>{message}</p>
      {error?.statusCode === 401 ? (
        <Link className="owner-attendance-link" to={ROUTES.login}>
          Sign in again
        </Link>
      ) : null}
      {error?.statusCode === 403 ? (
        <Link className="owner-attendance-link" to={ROUTES.accessDenied}>
          View access details
        </Link>
      ) : null}
      {!isAuthorizationError ? (
        <Button onClick={onRetry} size="sm" variant="secondary">
          <RefreshCw aria-hidden="true" size={15} />
          Retry
        </Button>
      ) : null}
    </div>
  )
}

function AttendanceMember({ member }) {
  const name = member?.name || 'Member unavailable'
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?'

  return (
    <span className="owner-attendance-member">
      <span aria-hidden="true" className="owner-attendance-member__avatar">
        {initials}
      </span>
      <span className="owner-attendance-member__identity">
        <strong>{name}</strong>
        <span>{member?.email || 'Member details unavailable'}</span>
      </span>
    </span>
  )
}

function AttendanceActions({ attendance, onDetails, onCheckOut, disabled }) {
  return (
    <div className="owner-attendance-actions">
      <Button
        aria-label={`View attendance details for ${attendance.member?.name || 'member'}`}
        onClick={() => onDetails(attendance.id)}
        size="sm"
        variant="secondary"
      >
        <Eye aria-hidden="true" size={15} />
        Details
      </Button>
      {!attendance.checkOut ? (
        <Button
          aria-label={`Check out ${attendance.member?.name || 'member'}`}
          disabled={disabled}
          onClick={() => onCheckOut(attendance)}
          size="sm"
          variant="ghost"
        >
          <LogOut aria-hidden="true" size={15} />
          Check out
        </Button>
      ) : null}
    </div>
  )
}

function AttendanceTable({
  attendance,
  onDetails,
  onCheckOut,
  isCheckingOut,
}) {
  return (
    <div className="owner-attendance-table-scroll">
      <table className="owner-attendance-table">
        <caption className="sr-only">
          Attendance records with check-in and check-out details
        </caption>
        <thead>
          <tr>
            <th scope="col">Member</th>
            <th scope="col">Attendance ID</th>
            <th scope="col">Date</th>
            <th scope="col">Check-in · UTC</th>
            <th scope="col">Check-out · UTC</th>
            <th scope="col">Duration</th>
            <th scope="col">Status</th>
            <th className="owner-attendance-table__action-heading" scope="col">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {attendance.map((record) => (
            <tr key={record.id}>
              <td><AttendanceMember member={record.member} /></td>
              <td>
                <span className="owner-attendance-id" title={record.id}>
                  {record.id.slice(0, 8).toUpperCase()}
                </span>
              </td>
              <td>{formatDate(record.attendanceDate)}</td>
              <td className="owner-attendance-time">{formatTime(record.checkIn)}</td>
              <td className="owner-attendance-time">
                {record.checkOut ? formatTime(record.checkOut) : 'Still inside'}
              </td>
              <td>{formatDuration(record.checkIn, record.checkOut)}</td>
              <td>
                <StatusBadge tone={record.checkOut ? 'neutral' : 'success'}>
                  {record.checkOut ? 'Checked out' : 'Inside'}
                </StatusBadge>
              </td>
              <td className="owner-attendance-table__actions">
                <AttendanceActions
                  attendance={record}
                  disabled={isCheckingOut}
                  onCheckOut={onCheckOut}
                  onDetails={onDetails}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AttendanceCards({
  attendance,
  onDetails,
  onCheckOut,
  isCheckingOut,
}) {
  return (
    <div className="owner-attendance-cards">
      {attendance.map((record) => (
        <Card as="article" className="owner-attendance-card" key={record.id}>
          <header className="owner-attendance-card__header">
            <AttendanceMember member={record.member} />
            <StatusBadge tone={record.checkOut ? 'neutral' : 'success'}>
              {record.checkOut ? 'Checked out' : 'Inside'}
            </StatusBadge>
          </header>
          <dl className="owner-attendance-card__facts">
            <div>
              <dt>Attendance ID</dt>
              <dd title={record.id}>{record.id.slice(0, 8).toUpperCase()}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{formatDate(record.attendanceDate)}</dd>
            </div>
            <div>
              <dt>Check-in · UTC</dt>
              <dd>{formatTime(record.checkIn)}</dd>
            </div>
            <div>
              <dt>Check-out · UTC</dt>
              <dd>{record.checkOut ? formatTime(record.checkOut) : 'Still inside'}</dd>
            </div>
            <div>
              <dt>Duration</dt>
              <dd>{formatDuration(record.checkIn, record.checkOut)}</dd>
            </div>
            <div>
              <dt>Method</dt>
              <dd>{record.method}</dd>
            </div>
          </dl>
          <AttendanceActions
            attendance={record}
            disabled={isCheckingOut}
            onCheckOut={onCheckOut}
            onDetails={onDetails}
          />
        </Card>
      ))}
    </div>
  )
}

function Pagination({ pagination, page, isLoading, onPageChange }) {
  if (!pagination || pagination.total === 0) {
    return null
  }

  const totalPages = Math.max(pagination.totalPages, 1)

  return (
    <nav aria-label="Attendance pages" className="owner-attendance-pagination">
      <p aria-live="polite">
        Page {pagination.page} of {totalPages}
        <span> · {pagination.total} records</span>
      </p>
      <div className="owner-attendance-pagination__controls">
        <Button
          aria-label="Previous attendance page"
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          Previous
        </Button>
        <Button
          aria-label="Next attendance page"
          disabled={isLoading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          size="sm"
          variant="secondary"
        >
          Next
          <ChevronRight aria-hidden="true" size={16} />
        </Button>
      </div>
    </nav>
  )
}

function AttendanceManagementPage() {
  const actionDialogRef = useRef(null)
  const detailsDialogRef = useRef(null)
  const [today] = useState(getUtcDate)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [listRetryCount, setListRetryCount] = useState(0)
  const [summaryRetryCount, setSummaryRetryCount] = useState(0)
  const [listState, setListState] = useState(null)
  const [summaryState, setSummaryState] = useState(null)
  const [gymRetryCount, setGymRetryCount] = useState(0)
  const [gymState, setGymState] = useState(null)
  const [modalMode, setModalMode] = useState(null)
  const [detailAttendanceId, setDetailAttendanceId] = useState('')
  const [detailState, setDetailState] = useState(null)
  const [detailRetryCount, setDetailRetryCount] = useState(0)
  const [checkInStep, setCheckInStep] = useState('select')
  const [memberSearchInput, setMemberSearchInput] = useState('')
  const [memberSearch, setMemberSearch] = useState('')
  const [memberRetryCount, setMemberRetryCount] = useState(0)
  const [memberRequestVersion, setMemberRequestVersion] = useState(0)
  const [memberState, setMemberState] = useState(null)
  const [selectedMember, setSelectedMember] = useState(null)
  const [selectedGymId, setSelectedGymId] = useState('')
  const [checkInError, setCheckInError] = useState(null)
  const [checkOutRecord, setCheckOutRecord] = useState(null)
  const [checkOutError, setCheckOutError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState(null)
  const hasDateFilter = Boolean(startDate || endDate)
  const dateRangeMessage = getDateRangeError(startDate, endDate)
  const dateRangeValid = !dateRangeMessage
  const summaryQuery = useMemo(
    () => startDate && endDate
      ? { startDate, endDate }
      : { date: today },
    [startDate, endDate, today],
  )
  const listRequestKey = JSON.stringify({
    page,
    limit: PAGE_SIZE,
    search,
    startDate,
    endDate,
    listRetryCount,
  })
  const hasCurrentList = listState?.key === listRequestKey
  const isListLoading = dateRangeValid
    && (!hasCurrentList || listState.status === 'loading')
  const listError = hasCurrentList && listState.status === 'error'
    ? listState.error
    : null
  const attendance = hasCurrentList && listState.status === 'success'
    ? listState.attendance
    : []
  const pagination = hasCurrentList && listState.status === 'success'
    ? listState.pagination
    : null

  const summaryRequestKey = JSON.stringify({
    ...summaryQuery,
    summaryRetryCount,
  })
  const hasCurrentSummary = summaryState?.key === summaryRequestKey
  const isSummaryLoading = dateRangeValid
    && (!hasCurrentSummary || summaryState.status === 'loading')
  const summaryError = hasCurrentSummary && summaryState.status === 'error'
    ? summaryState.error
    : null
  const summary = hasCurrentSummary && summaryState.status === 'success'
    ? summaryState.summary
    : null

  const gymRequestKey = String(gymRetryCount)
  const hasCurrentGyms = gymState?.key === gymRequestKey
  const gyms = hasCurrentGyms && gymState.status === 'success'
    ? gymState.gyms
    : []
  const gymLoadError = hasCurrentGyms && gymState.status === 'error'
    ? gymState.error
    : null
  const isLoadingGyms = !hasCurrentGyms || gymState.status === 'loading'
  const isMultipleGyms = gyms.length > 1
  const memberRequestKey = JSON.stringify({
    search: memberSearch,
    memberRetryCount,
    session: memberRequestVersion,
  })
  const isMemberSearchPending = memberSearchInput.trim() !== memberSearch
  const hasCurrentMembers = !isMemberSearchPending
    && memberState?.key === memberRequestKey
  const isLoadingMembers = modalMode === 'checkin'
    && (!hasCurrentMembers || memberState.status === 'loading')
  const memberError = hasCurrentMembers && memberState.status === 'error'
    ? memberState.error
    : null
  const memberChoices = hasCurrentMembers && memberState.status === 'success'
    ? memberState.members
    : []
  const detailRequestKey = detailAttendanceId
    ? `${detailAttendanceId}:${detailRetryCount}`
    : ''
  const hasCurrentDetail = detailState?.key === detailRequestKey
  const isDetailLoading = Boolean(detailAttendanceId)
    && (!hasCurrentDetail || detailState.status === 'loading')
  const detailError = hasCurrentDetail && detailState.status === 'error'
    ? detailState.error
    : null
  const detailAttendance = hasCurrentDetail && detailState.status === 'success'
    ? detailState.attendance
    : null
  const isSearching = searchInput.trim() !== search
  const hasAnyModal = Boolean(modalMode || detailAttendanceId)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    if (!dateRangeValid) {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = listRequestKey
    const filters = {
      page,
      limit: PAGE_SIZE,
      search,
    }

    if (startDate && endDate) {
      filters.startDate = startDate
      filters.endDate = endDate
    }

    getAttendance(filters, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }

        const lastAvailablePage = Math.max(result.pagination.totalPages, 1)

        if (page > lastAvailablePage) {
          setPage(lastAvailablePage)
          return
        }

        setListState({
          key: requestKey,
          status: 'success',
          attendance: result.attendance,
          pagination: result.pagination,
        })
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListState({
            key: requestKey,
            status: 'error',
            error,
          })
        }
      })

    return () => controller.abort()
  }, [
    page,
    search,
    startDate,
    endDate,
    dateRangeValid,
    listRetryCount,
    listRequestKey,
  ])

  useEffect(() => {
    if (!dateRangeValid) {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = summaryRequestKey

    getAttendanceSummary(summaryQuery, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setSummaryState({
            key: requestKey,
            status: 'success',
            summary: result,
          })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSummaryState({
            key: requestKey,
            status: 'error',
            error,
          })
        }
      })

    return () => controller.abort()
  }, [
    dateRangeValid,
    summaryQuery,
    summaryRequestKey,
  ])

  useEffect(() => {
    const controller = new AbortController()
    const requestKey = String(gymRetryCount)

    getAttendanceGyms({ signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setGymState({
            key: requestKey,
            status: 'success',
            gyms: result.gyms,
            error: null,
          })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setGymState({ key: requestKey, status: 'error', gyms: [], error })
        }
      })

    return () => controller.abort()
  }, [gymRetryCount])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setMemberSearch(memberSearchInput.trim())
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [memberSearchInput])

  useEffect(() => {
    if (modalMode !== 'checkin') {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = memberRequestKey

    getMembers(
      {
        page: 1,
        limit: MEMBER_PAGE_SIZE,
        search: memberSearch,
        membershipStatus: 'active',
        accountStatus: 'active',
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setMemberState({
            key: requestKey,
            status: 'success',
            members: result.members,
            total: result.pagination.total,
          })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setMemberState({ key: requestKey, status: 'error', error })
        }
      })

    return () => controller.abort()
  }, [modalMode, memberSearch, memberRetryCount, memberRequestKey])

  useEffect(() => {
    if (!detailAttendanceId) {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = detailRequestKey

    getAttendanceDetails(detailAttendanceId, { signal: controller.signal })
      .then(({ attendance: result }) => {
        if (!controller.signal.aborted) {
          setDetailState({
            key: requestKey,
            status: 'success',
            attendance: result,
          })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDetailState({ key: requestKey, status: 'error', error })
        }
      })

    return () => controller.abort()
  }, [detailAttendanceId, detailRetryCount, detailRequestKey])

  useEffect(() => {
    if (!hasAnyModal) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [hasAnyModal])

  const retryList = () => setListRetryCount((current) => current + 1)
  const retrySummary = () => setSummaryRetryCount((current) => current + 1)

  const openCheckIn = () => {
    setNotice(null)
    setCheckInError(null)
    setCheckInStep('select')
    setMemberSearchInput('')
    setMemberSearch('')
    setMemberRequestVersion((current) => current + 1)
    setSelectedMember(null)
    setSelectedGymId('')
    setModalMode('checkin')
  }

  const closeModal = () => {
    if (!isSubmitting) {
      setModalMode(null)
      setCheckOutRecord(null)
      setCheckInError(null)
      setCheckOutError(null)
    }
  }

  useModalAccessibility(
    Boolean(modalMode),
    actionDialogRef,
    closeModal,
  )

  const handleMemberChoice = (event) => {
    const selected = memberChoices.find(
      (member) => member.id === event.target.value,
    )
    setSelectedMember(selected || null)
    setCheckInError(null)
  }

  const reviewCheckIn = (event) => {
    event.preventDefault()

    if (!selectedMember) {
      setCheckInError(new Error('Choose a member before continuing.'))
      return
    }

    if (isMultipleGyms && !selectedGymId) {
      setCheckInError(new Error('Choose the gym for this check-in.'))
      return
    }

    if (gyms.length === 0) {
      setCheckInError(new Error('No owner-managed gym is available for check-in.'))
      return
    }

    setCheckInError(null)
    setCheckInStep('confirm')
  }

  const confirmCheckIn = async () => {
    if (!selectedMember || isSubmitting) {
      return
    }

    setIsSubmitting(true)
    setCheckInError(null)

    try {
      const { attendance: created } = await createManualCheckIn({
        memberId: selectedMember.id,
        gymId: isMultipleGyms ? selectedGymId : undefined,
      })
      setNotice({
        type: 'success',
        message: `Check-in recorded for ${created.member?.name || selectedMember.name}.`,
      })
      setModalMode(null)
      setCheckInStep('select')
      setStartDate(today)
      setEndDate(today)
      setPage(1)
      retryList()
      retrySummary()
    } catch (error) {
      setCheckInError(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const requestCheckOut = (record) => {
    setNotice(null)
    setCheckOutError(null)
    setCheckOutRecord(record)
    setModalMode('checkout')
  }

  const confirmCheckOut = async () => {
    if (!checkOutRecord || isSubmitting) {
      return
    }

    setIsSubmitting(true)
    setCheckOutError(null)

    try {
      const { attendance: updated } = await checkOutAttendance(checkOutRecord.id)
      setNotice({
        type: 'success',
        message: `Check-out recorded for ${updated.member?.name || checkOutRecord.member?.name || 'member'}.`,
      })
      setModalMode(null)
      setCheckOutRecord(null)
      retryList()
      retrySummary()
    } catch (error) {
      setCheckOutError(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const openDetails = (attendanceId) => {
    setDetailAttendanceId(attendanceId)
    setDetailRetryCount((current) => current + 1)
  }

  const closeDetails = () => {
    if (!isSubmitting) {
      setDetailAttendanceId('')
      setDetailState(null)
    }
  }

  useModalAccessibility(
    Boolean(detailAttendanceId),
    detailsDialogRef,
    closeDetails,
  )

  const changeDate = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  const summaryLabel = startDate && endDate
    ? startDate === endDate
      ? formatDate(`${startDate}T00:00:00.000Z`)
      : `${formatDate(`${startDate}T00:00:00.000Z`)} – ${formatDate(`${endDate}T00:00:00.000Z`)}`
    : 'Today · UTC'

  return (
    <div className="owner-attendance-page">
      <header className="owner-attendance-page__header">
        <div className="owner-attendance-page__heading">
          <span className="owner-attendance-eyebrow">
            <ClipboardCheck aria-hidden="true" size={14} />
            Gate &amp; access control · UTC
          </span>
          <h1>Attendance Management</h1>
          <p>Review member visits, attendance summaries and check-out status.</p>
        </div>
        <div className="owner-attendance-page__header-actions">
          <div className="owner-attendance-count">
            <strong>{pagination?.total ?? '—'}</strong>
            <span>Records<br />in this view</span>
          </div>
          <Button
            disabled={isLoadingGyms || Boolean(gymLoadError) || gyms.length === 0}
            onClick={openCheckIn}
          >
            <LogIn aria-hidden="true" size={16} />
            Manual check-in
          </Button>
        </div>
      </header>

      {notice ? (
        <div
          className={`owner-attendance-notice owner-attendance-notice--${notice.type}`}
          role={notice.type === 'error' ? 'alert' : 'status'}
        >
          {notice.type === 'success' ? (
            <Check aria-hidden="true" size={18} />
          ) : (
            <AlertCircle aria-hidden="true" size={18} />
          )}
          <span>{notice.message}</span>
          <button
            aria-label="Dismiss message"
            className="owner-attendance-icon-button"
            onClick={() => setNotice(null)}
            type="button"
          >
            <X aria-hidden="true" size={16} />
          </button>
        </div>
      ) : null}

      {gymLoadError ? (
        <div className="owner-attendance-gym-error" role="alert">
          <p>{getAttendanceErrorMessage(gymLoadError)}</p>
          <Button
            onClick={() => setGymRetryCount((current) => current + 1)}
            size="sm"
            variant="secondary"
          >
            Retry gym list
          </Button>
        </div>
      ) : null}
      {hasCurrentGyms
        && gymState.status === 'success'
        && gyms.length === 0 ? (
        <p className="owner-attendance-gym-error" role="status">
          No gym is available for this owner. Create a gym before recording attendance.
        </p>
      ) : null}

      <section
        aria-busy={isSummaryLoading}
        aria-labelledby="owner-attendance-summary-title"
        className="owner-attendance-summary"
      >
        <header className="owner-attendance-section-heading">
          <div>
            <span className="owner-attendance-eyebrow">Visit metrics</span>
            <h2 id="owner-attendance-summary-title">Attendance Summary</h2>
          </div>
          <span className="owner-attendance-summary__range">{summaryLabel}</span>
        </header>

        {!dateRangeValid ? (
          <p className="owner-attendance-inline-error" role="alert">
            {dateRangeMessage}
          </p>
        ) : isSummaryLoading ? (
          <LoadingState label="Loading attendance summary…" />
        ) : summaryError ? (
          <RequestError
            error={summaryError}
            onRetry={retrySummary}
            scope="summary"
          />
        ) : summary ? (
          <>
            <div className="owner-attendance-stats">
              <Card className="owner-attendance-stat">
                <span>Total visits</span>
                <strong>{summary.total.toLocaleString('en-IN')}</strong>
                <small>Recorded check-ins</small>
              </Card>
              <Card className="owner-attendance-stat owner-attendance-stat--highlight">
                <span>Inside now</span>
                <strong>{summary.currentlyCheckedIn.toLocaleString('en-IN')}</strong>
                <small>Not checked out</small>
              </Card>
              <Card className="owner-attendance-stat">
                <span>Checked out</span>
                <strong>{summary.checkedOut.toLocaleString('en-IN')}</strong>
                <small>Completed visits</small>
              </Card>
            </div>
            <div className="owner-attendance-daily">
              <h3>
                <CalendarDays aria-hidden="true" size={16} />
                Daily attendance
              </h3>
              {summary.daily.length > 0 ? (
                <div className="owner-attendance-daily__scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Date · UTC</th>
                        <th scope="col">Visits</th>
                        <th scope="col">Inside</th>
                        <th scope="col">Checked out</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.daily.map((day) => (
                        <tr key={day.date}>
                          <td>{formatDate(`${day.date}T00:00:00.000Z`)}</td>
                          <td>{day.total.toLocaleString('en-IN')}</td>
                          <td>{day.currentlyCheckedIn.toLocaleString('en-IN')}</td>
                          <td>{day.checkedOut.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="owner-attendance-muted">No summary data for this period.</p>
              )}
            </div>
          </>
        ) : null}
      </section>

      <Card
        aria-labelledby="owner-attendance-history-title"
        as="section"
        className="owner-attendance-directory"
      >
        <header className="owner-attendance-section-heading">
          <div>
            <span className="owner-attendance-eyebrow">Audit logs</span>
            <h2 id="owner-attendance-history-title">Attendance History</h2>
          </div>
          <span className="owner-attendance-muted">
            {isListLoading
              ? 'Loading records…'
              : `${pagination?.total ?? 0} records`}
          </span>
        </header>

        <div className="owner-attendance-filters">
          <label className="owner-attendance-search">
            <span>Search members</span>
            <span className="owner-attendance-search__control">
              <Search aria-hidden="true" size={17} />
              <input
                autoComplete="off"
                maxLength={100}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Name, email or member ID"
                type="search"
                value={searchInput}
              />
            </span>
          </label>
          <label>
            <span>From date · UTC</span>
            <input
              max={today}
              onChange={changeDate(setStartDate)}
              type="date"
              value={startDate}
            />
          </label>
          <label>
            <span>To date · UTC</span>
            <input
              max={today}
              onChange={changeDate(setEndDate)}
              type="date"
              value={endDate}
            />
          </label>
          <div className="owner-attendance-filter-actions">
            <Button
              disabled={startDate === today && endDate === today}
              onClick={() => {
                setStartDate(today)
                setEndDate(today)
                setPage(1)
              }}
              size="sm"
              variant="secondary"
            >
              Today
            </Button>
            <Button
              disabled={!hasDateFilter}
              onClick={() => {
                setStartDate('')
                setEndDate('')
                setPage(1)
              }}
              size="sm"
              variant="ghost"
            >
              All dates
            </Button>
          </div>
        </div>

        {dateRangeMessage ? (
          <p className="owner-attendance-inline-error" role="alert">
            {dateRangeMessage}
          </p>
        ) : null}
        {isSearching ? (
          <p className="owner-attendance-search-pending" role="status">
            Updating member search…
          </p>
        ) : null}

        {!dateRangeValid ? (
          <div className="owner-attendance-state owner-attendance-state--error" role="alert">
            <AlertCircle aria-hidden="true" size={22} />
            <p>Correct the date range above to load attendance records.</p>
          </div>
        ) : isListLoading ? (
          <LoadingState />
        ) : listError ? (
          <RequestError error={listError} onRetry={retryList} />
        ) : attendance.length === 0 ? (
          <div className="owner-attendance-empty">
            <span aria-hidden="true" className="owner-attendance-empty__icon">
              <Users size={22} />
            </span>
            <h3>{search || hasDateFilter ? 'No matching attendance' : 'No attendance records yet'}</h3>
            <p>
              {search || hasDateFilter
                ? 'Try another member search or date range. No records have been added to this result.'
                : 'Member check-ins will appear here after they are recorded.'}
            </p>
            {search || hasDateFilter ? (
              <Button
                onClick={() => {
                  setSearchInput('')
                  setSearch('')
                  setStartDate('')
                  setEndDate('')
                  setPage(1)
                }}
                size="sm"
                variant="secondary"
              >
                Clear search and dates
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <AttendanceTable
              attendance={attendance}
              isCheckingOut={isSubmitting}
              onCheckOut={requestCheckOut}
              onDetails={openDetails}
            />
            <AttendanceCards
              attendance={attendance}
              isCheckingOut={isSubmitting}
              onCheckOut={requestCheckOut}
              onDetails={openDetails}
            />
            <Pagination
              isLoading={isListLoading}
              onPageChange={setPage}
              page={page}
              pagination={pagination}
            />
          </>
        )}
      </Card>

      {modalMode === 'checkin' ? (
        <div
          className="owner-attendance-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <section
            aria-labelledby="owner-attendance-checkin-title"
            aria-modal="true"
            className="owner-attendance-modal"
            ref={actionDialogRef}
            role="dialog"
          >
            <header className="owner-attendance-modal__header">
              <div>
                <span className="owner-attendance-eyebrow">Owner check-in</span>
                <h2 id="owner-attendance-checkin-title">Manual Attendance</h2>
              </div>
              <button
                aria-label="Close manual check-in"
                className="owner-attendance-icon-button"
                disabled={isSubmitting}
                onClick={closeModal}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </header>

            {checkInStep === 'select' ? (
              <form className="owner-attendance-form" onSubmit={reviewCheckIn}>
                <label className="owner-attendance-field">
                  <span>Find active member</span>
                  <span className="owner-attendance-search__control">
                    <Search aria-hidden="true" size={17} />
                    <input
                      autoComplete="off"
                      maxLength={100}
                      onChange={(event) => {
                        setMemberSearchInput(event.target.value)
                        setSelectedMember(null)
                        setCheckInError(null)
                      }}
                      placeholder="Search name, email or phone"
                      type="search"
                      value={memberSearchInput}
                    />
                  </span>
                </label>

                <label className="owner-attendance-field">
                  <span>Select member</span>
                  <select
                    onChange={handleMemberChoice}
                    required
                    value={selectedMember?.id || ''}
                  >
                    <option value="">
                      {isLoadingMembers
                        ? 'Loading active members…'
                        : 'Choose a member'}
                    </option>
                    {selectedMember
                      && !memberChoices.some(
                        (member) => member.id === selectedMember.id,
                      ) ? (
                        <option value={selectedMember.id}>
                          {selectedMember.name} · {selectedMember.email}
                        </option>
                      ) : null}
                    {memberChoices.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name} · {member.email}
                      </option>
                    ))}
                  </select>
                </label>

                {hasCurrentMembers
                  && memberState?.status === 'success'
                  && memberState.total > MEMBER_PAGE_SIZE ? (
                    <p className="owner-attendance-muted">
                      Showing the first {MEMBER_PAGE_SIZE} matches. Refine the search to find another member.
                    </p>
                  ) : null}
                {isLoadingMembers ? (
                  <LoadingState label="Loading eligible member list…" />
                ) : memberError ? (
                  <div className="owner-attendance-form-error" role="alert">
                    <p>{getAttendanceErrorMessage(memberError, 'members')}</p>
                    <Button
                      onClick={() => setMemberRetryCount((current) => current + 1)}
                      size="sm"
                      variant="secondary"
                    >
                      Retry member list
                    </Button>
                  </div>
                ) : memberChoices.length === 0 ? (
                  <p className="owner-attendance-muted">
                    No active member records match this search. The server will verify current membership eligibility before check-in.
                  </p>
                ) : null}

                {gyms.length > 1 ? (
                  <label className="owner-attendance-field">
                    <span>Gym location</span>
                    <select
                      onChange={(event) => setSelectedGymId(event.target.value)}
                      required
                      value={selectedGymId}
                    >
                      <option value="">Choose one of your gyms</option>
                      {gyms.map((gym) => (
                        <option key={gym.id} value={gym.id}>{gym.name}</option>
                      ))}
                    </select>
                  </label>
                ) : gyms.length === 1 ? (
                  <div className="owner-attendance-gym-summary">
                    <span>Gym</span>
                    <strong>{gyms[0].name}</strong>
                  </div>
                ) : null}

                <p className="owner-attendance-form-hint">
                  Check-in time and active membership eligibility are verified by the server.
                </p>
                {checkInError ? (
                  <p className="owner-attendance-inline-error" role="alert">
                    {checkInError.statusCode
                      ? getAttendanceErrorMessage(checkInError, 'mutation')
                      : checkInError.message}
                  </p>
                ) : null}
                <footer className="owner-attendance-modal__actions">
                  <Button
                    disabled={isSubmitting}
                    onClick={closeModal}
                    variant="secondary"
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={
                      isLoadingGyms
                      || gyms.length === 0
                      || isLoadingMembers
                      || Boolean(memberError)
                      || memberChoices.length === 0
                    }
                    type="submit"
                  >
                    Review check-in
                  </Button>
                </footer>
              </form>
            ) : (
              <div className="owner-attendance-confirmation">
                <p>Review the member and gym before recording this check-in.</p>
                <dl>
                  <div>
                    <dt>Member</dt>
                    <dd>{selectedMember?.name || 'Member unavailable'}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{selectedMember?.email || '—'}</dd>
                  </div>
                  <div>
                    <dt>Gym</dt>
                    <dd>
                      {gyms.find((gym) => gym.id === selectedGymId)?.name
                        || gyms[0]?.name
                        || 'Gym unavailable'}
                    </dd>
                  </div>
                  <div>
                    <dt>Check-in time</dt>
                    <dd>Set by server</dd>
                  </div>
                </dl>
                {checkInError ? (
                  <p className="owner-attendance-inline-error" role="alert">
                    {checkInError.statusCode
                      ? getAttendanceErrorMessage(checkInError, 'mutation')
                      : checkInError.message}
                  </p>
                ) : null}
                <footer className="owner-attendance-modal__actions">
                  <Button
                    disabled={isSubmitting}
                    onClick={() => {
                      setCheckInError(null)
                      setCheckInStep('select')
                    }}
                    variant="secondary"
                  >
                    Back
                  </Button>
                  <Button disabled={isSubmitting} onClick={confirmCheckIn}>
                    {isSubmitting ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="owner-attendance-spinner"
                        size={16}
                      />
                    ) : (
                      <Check aria-hidden="true" size={16} />
                    )}
                    {isSubmitting ? 'Recording…' : 'Confirm check-in'}
                  </Button>
                </footer>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {modalMode === 'checkout' && checkOutRecord ? (
        <div
          className="owner-attendance-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <section
            aria-labelledby="owner-attendance-checkout-title"
            aria-modal="true"
            className="owner-attendance-modal owner-attendance-modal--compact"
            ref={actionDialogRef}
            role="dialog"
          >
            <header className="owner-attendance-modal__header">
              <div>
                <span className="owner-attendance-eyebrow">Gate log</span>
                <h2 id="owner-attendance-checkout-title">Confirm check-out</h2>
              </div>
              <button
                aria-label="Close check-out confirmation"
                className="owner-attendance-icon-button"
                disabled={isSubmitting}
                onClick={closeModal}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </header>
            <div className="owner-attendance-confirmation">
              <p>
                Record a server-timed check-out for{' '}
                <strong>{checkOutRecord.member?.name || 'this member'}</strong>?
                This action cannot be repeated.
              </p>
              <dl>
                <div>
                  <dt>Check-in</dt>
                  <dd>{formatTime(checkOutRecord.checkIn)}</dd>
                </div>
                <div>
                  <dt>Date · UTC</dt>
                  <dd>{formatDate(checkOutRecord.attendanceDate)}</dd>
                </div>
              </dl>
              {checkOutError ? (
                <p className="owner-attendance-inline-error" role="alert">
                  {getAttendanceErrorMessage(checkOutError, 'mutation')}
                </p>
              ) : null}
              <footer className="owner-attendance-modal__actions">
                <Button
                  disabled={isSubmitting}
                  onClick={closeModal}
                  variant="secondary"
                >
                  Cancel
                </Button>
                <Button
                  disabled={isSubmitting}
                  onClick={confirmCheckOut}
                  variant="primary"
                >
                  {isSubmitting ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="owner-attendance-spinner"
                      size={16}
                    />
                  ) : (
                    <LogOut aria-hidden="true" size={16} />
                  )}
                  {isSubmitting ? 'Recording…' : 'Confirm check-out'}
                </Button>
              </footer>
            </div>
          </section>
        </div>
      ) : null}

      {detailAttendanceId ? (
        <div
          className="owner-attendance-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDetails()
            }
          }}
        >
          <section
            aria-labelledby="owner-attendance-detail-title"
            aria-modal="true"
            className="owner-attendance-modal"
            ref={detailsDialogRef}
            role="dialog"
          >
            <header className="owner-attendance-modal__header">
              <div>
                <span className="owner-attendance-eyebrow">Attendance record</span>
                <h2 id="owner-attendance-detail-title">Visit Details</h2>
              </div>
              <button
                aria-label="Close attendance details"
                className="owner-attendance-icon-button"
                onClick={closeDetails}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </header>
            {isDetailLoading ? (
              <LoadingState label="Loading attendance details…" />
            ) : detailError ? (
              <RequestError
                error={detailError}
                onRetry={() => setDetailRetryCount((current) => current + 1)}
                scope="detail"
              />
            ) : detailAttendance ? (
              <div className="owner-attendance-detail">
                <AttendanceMember member={detailAttendance.member} />
                <dl className="owner-attendance-detail__facts">
                  <div>
                    <dt>Attendance ID</dt>
                    <dd>{detailAttendance.id}</dd>
                  </div>
                  <div>
                    <dt>Gym ID</dt>
                    <dd>{detailAttendance.gymId}</dd>
                  </div>
                  <div>
                    <dt>Date · UTC</dt>
                    <dd>{formatDate(detailAttendance.attendanceDate)}</dd>
                  </div>
                  <div>
                    <dt>Check-in · UTC</dt>
                    <dd>{formatTime(detailAttendance.checkIn)}</dd>
                  </div>
                  <div>
                    <dt>Check-out · UTC</dt>
                    <dd>
                      {detailAttendance.checkOut
                        ? formatTime(detailAttendance.checkOut)
                        : 'Still inside'}
                    </dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>
                      {formatDuration(
                        detailAttendance.checkIn,
                        detailAttendance.checkOut,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Entry method</dt>
                    <dd>{detailAttendance.method}</dd>
                  </div>
                  <div>
                    <dt>Record created</dt>
                    <dd>{formatTime(detailAttendance.createdAt)}</dd>
                  </div>
                </dl>
                {!detailAttendance.checkOut ? (
                  <Button
                    onClick={() => {
                      closeDetails()
                      requestCheckOut(detailAttendance)
                    }}
                    variant="secondary"
                  >
                    <LogOut aria-hidden="true" size={16} />
                    Check out member
                  </Button>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  )
}

export default AttendanceManagementPage
