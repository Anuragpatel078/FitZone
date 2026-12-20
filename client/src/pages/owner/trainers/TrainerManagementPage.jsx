import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Eye,
  LoaderCircle,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, StatusBadge } from '../../../components/ui'
import ImageUploadField from '../../../components/ui/ImageUploadField'
import {
  createTrainer,
  getTrainerDetails,
  getTrainers,
  updateTrainer,
  updateTrainerStatus,
} from '../../../services/trainers.service'
import {
  getTrainerErrorMessage,
  getTrainerFieldErrors,
} from '../../../services/trainersApiContract'
import { resolveMediaUrl } from '../../../services/mediaUrl'
import { ROUTES } from '../../../routes/routeConfig'
import useModalAccessibility from '../../../hooks/useModalAccessibility'
import './TrainerManagementPage.css'

const PAGE_SIZE = 12
const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  profileImage: '',
  specialization: '',
  experience: '',
  bio: '',
  availability: '',
}
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const hasControlCharacters = (value) =>
  [...value].some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })

const getInitials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  || '?'

const getTrainerForm = (trainer) => ({
  name: trainer.name,
  email: trainer.email,
  phone: trainer.phone,
  profileImage: trainer.profileImage ?? '',
  specialization: trainer.specialization,
  experience: String(trainer.experience),
  bio: trainer.bio ?? '',
  availability: trainer.availability ?? '',
})

const validateTrainerForm = (form) => {
  const errors = {}
  const name = form.name.trim()
  const email = form.email.trim()
  const phone = form.phone.trim()
  const specialization = form.specialization.trim()
  const experience = Number(form.experience)
  const profileImage = form.profileImage.trim()
  const bio = form.bio.trim()
  const availability = form.availability.trim()

  if (!name || name.length > 100) {
    errors.name = 'Enter a name between 1 and 100 characters.'
  }

  if (!emailPattern.test(email) || email.length > 254) {
    errors.email = 'Enter a valid email address of 254 characters or fewer.'
  }

  if (!phone || phone.length > 20) {
    errors.phone = 'Enter a phone number of 20 characters or fewer.'
  }

  if (!specialization || specialization.length > 150) {
    errors.specialization = 'Enter a specialization of 150 characters or fewer.'
  }

  if (
    !form.experience.trim()
    || !Number.isSafeInteger(experience)
    || experience < 0
  ) {
    errors.experience = 'Enter a non-negative whole number of years.'
  }

  if (profileImage) {
    const isRelativePath = profileImage.startsWith('/')
      && !profileImage.startsWith('//')
      && !profileImage.includes('\\')
    const isSecureUrl = (() => {
      try {
        const url = new URL(profileImage)
        return url.protocol === 'https:'
          && !url.username
          && !url.password
      } catch {
        return false
      }
    })()

    if (
      profileImage.length > 2048
      || (!isRelativePath && !isSecureUrl)
      || hasControlCharacters(profileImage)
    ) {
      errors.profileImage = 'Use an HTTPS image URL or a root-relative path.'
    }
  }

  if (bio.length > 2000) {
    errors.bio = 'Bio must be 2,000 characters or fewer.'
  }

  if (availability.length > 500) {
    errors.availability = 'Availability notes must be 500 characters or fewer.'
  }

  return errors
}

const getTrainerPayload = (form) => ({
  name: form.name.trim(),
  email: form.email.trim(),
  phone: form.phone.trim(),
  profileImage: form.profileImage.trim() || null,
  specialization: form.specialization.trim(),
  experience: Number(form.experience),
  bio: form.bio.trim() || null,
  availability: form.availability.trim() || null,
})

function TrainerAvatar({ trainer, size = 'regular' }) {
  const [failedImageUrl, setFailedImageUrl] = useState('')
  const imageFailed = Boolean(trainer.profileImage)
    && failedImageUrl === trainer.profileImage

  return (
    <span
      aria-hidden="true"
      className={`owner-trainer-avatar owner-trainer-avatar--${size}`}
    >
      {trainer.profileImage && !imageFailed ? (
        <img
          alt=""
          onError={() => setFailedImageUrl(trainer.profileImage)}
          src={resolveMediaUrl(trainer.profileImage)}
        />
      ) : (
        getInitials(trainer.name)
      )}
    </span>
  )
}

function LoadingState({ label = 'Loading trainers…' }) {
  return (
    <div
      aria-live="polite"
      className="owner-trainer-state"
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="owner-trainer-spinner"
        size={23}
      />
      <span>{label}</span>
    </div>
  )
}

function RequestError({ error, scope, onRetry }) {
  const message = getTrainerErrorMessage(error, scope)
  const isAuthorizationError = error?.statusCode === 401
    || error?.statusCode === 403

  return (
    <div className="owner-trainer-state owner-trainer-state--error" role="alert">
      <AlertCircle aria-hidden="true" size={24} />
      <p>{message}</p>
      {error?.statusCode === 401 ? (
        <Link className="owner-trainer-text-link" to={ROUTES.login}>
          Sign in again
        </Link>
      ) : null}
      {error?.statusCode === 403 ? (
        <Link className="owner-trainer-text-link" to={ROUTES.accessDenied}>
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

function EmptyState({ hasFilters, onClearFilters, onCreate }) {
  return (
    <div className="owner-trainer-empty">
      <span aria-hidden="true" className="owner-trainer-empty__icon">
        <Dumbbell size={22} />
      </span>
      <h2>{hasFilters ? 'No matching trainers' : 'No trainers yet'}</h2>
      <p>
        {hasFilters
          ? 'Try another search or clear the selected filters.'
          : 'Add a trainer profile to start building your coaching roster.'}
      </p>
      {hasFilters ? (
        <Button onClick={onClearFilters} size="sm" variant="secondary">
          Clear search and filters
        </Button>
      ) : (
        <Button onClick={onCreate} size="sm">
          <Plus aria-hidden="true" size={16} />
          Add trainer
        </Button>
      )}
    </div>
  )
}

function TrainerCard({
  trainer,
  isSelected,
  isStatusUpdating,
  onView,
  onEdit,
  onRequestStatusChange,
}) {
  return (
    <Card
      as="article"
      className={`owner-trainer-card${isSelected ? ' owner-trainer-card--selected' : ''}`}
    >
      <div className="owner-trainer-card__header">
        <TrainerAvatar trainer={trainer} />
        <div className="owner-trainer-card__identity">
          <div className="owner-trainer-card__title">
            <h3>{trainer.name}</h3>
            <StatusBadge tone={trainer.isActive ? 'success' : 'neutral'}>
              {trainer.isActive ? 'Active' : 'Inactive'}
            </StatusBadge>
          </div>
          <p>{trainer.specialization}</p>
        </div>
      </div>

      <div className="owner-trainer-card__details">
        <span>
          <Mail aria-hidden="true" size={15} />
          {trainer.email}
        </span>
        <span>
          <Phone aria-hidden="true" size={15} />
          {trainer.phone}
        </span>
        <span>
          <UserRound aria-hidden="true" size={15} />
          {trainer.experience} {trainer.experience === 1 ? 'year' : 'years'} experience
        </span>
      </div>

      <div className="owner-trainer-card__actions">
        <Button
          aria-label={`View profile for ${trainer.name}`}
          onClick={() => onView(trainer.id)}
          size="sm"
          variant="primary"
        >
          <Eye aria-hidden="true" size={15} />
          View profile
        </Button>
        <Button
          aria-label={`Edit ${trainer.name}`}
          onClick={() => onEdit(trainer)}
          size="sm"
          variant="secondary"
        >
          <Pencil aria-hidden="true" size={15} />
          Edit
        </Button>
        <Button
          aria-label={`${trainer.isActive ? 'Deactivate' : 'Activate'} ${trainer.name}`}
          disabled={isStatusUpdating}
          onClick={() => onRequestStatusChange(trainer)}
          size="sm"
          variant="ghost"
        >
          {isStatusUpdating ? (
            <LoaderCircle
              aria-hidden="true"
              className="owner-trainer-spinner"
              size={15}
            />
          ) : null}
          {trainer.isActive ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </Card>
  )
}

function Pagination({ pagination, page, isLoading, onPageChange }) {
  if (!pagination || pagination.total === 0) {
    return null
  }

  const totalPages = Math.max(pagination.totalPages, 1)

  return (
    <nav
      aria-label="Trainer pages"
      className="owner-trainer-pagination"
    >
      <p aria-live="polite">
        Page {pagination.page} of {totalPages}
        <span> · {pagination.total} trainers</span>
      </p>
      <div className="owner-trainer-pagination__controls">
        <Button
          aria-label="Previous page"
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          Previous
        </Button>
        <Button
          aria-label="Next page"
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

function TrainerDetails({ trainer, onEdit, onRequestStatusChange, isStatusUpdating }) {
  return (
    <div className="owner-trainer-detail">
      <header className="owner-trainer-detail__header">
        <div className="owner-trainer-detail__identity">
          <TrainerAvatar size="large" trainer={trainer} />
          <div>
            <span className="owner-trainer-eyebrow">Trainer profile</span>
            <div className="owner-trainer-detail__title">
              <h2>{trainer.name}</h2>
              <StatusBadge tone={trainer.isActive ? 'success' : 'neutral'}>
                {trainer.isActive ? 'Active' : 'Inactive'}
              </StatusBadge>
            </div>
            <p>{trainer.specialization}</p>
          </div>
        </div>
        <div className="owner-trainer-detail__actions">
          <Button onClick={() => onEdit(trainer)} size="sm" variant="secondary">
            <Pencil aria-hidden="true" size={15} />
            Edit profile
          </Button>
          <Button
            disabled={isStatusUpdating}
            onClick={() => onRequestStatusChange(trainer)}
            size="sm"
            variant={trainer.isActive ? 'danger' : 'primary'}
          >
            {isStatusUpdating ? (
              <LoaderCircle
                aria-hidden="true"
                className="owner-trainer-spinner"
                size={15}
              />
            ) : null}
            {trainer.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      </header>

      <div className="owner-trainer-detail__grid">
        <Card className="owner-trainer-detail-card">
          <span className="owner-trainer-eyebrow">Professional information</span>
          <dl className="owner-trainer-detail-list">
            <div>
              <dt>Email</dt>
              <dd>{trainer.email}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{trainer.phone}</dd>
            </div>
            <div>
              <dt>Experience</dt>
              <dd>{trainer.experience} {trainer.experience === 1 ? 'year' : 'years'}</dd>
            </div>
            <div>
              <dt>Availability notes</dt>
              <dd>{trainer.availability || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Added</dt>
              <dd>{formatDate(trainer.createdAt)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="owner-trainer-detail-card owner-trainer-detail-card--bio">
          <span className="owner-trainer-eyebrow">Bio</span>
          <p>{trainer.bio || 'No biography has been added.'}</p>
        </Card>
      </div>
    </div>
  )
}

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

function TrainerManagementPage() {
  const editorDialogRef = useRef(null)
  const confirmationDialogRef = useRef(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [reloadCount, setReloadCount] = useState(0)
  const [listState, setListState] = useState(null)
  const [selectedTrainerId, setSelectedTrainerId] = useState('')
  const [detailsState, setDetailsState] = useState(null)
  const [detailsReloadCount, setDetailsReloadCount] = useState(0)
  const [editorMode, setEditorMode] = useState(null)
  const [editingTrainerId, setEditingTrainerId] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [formErrorStatus, setFormErrorStatus] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmationTrainer, setConfirmationTrainer] = useState(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [statusError, setStatusError] = useState(null)
  const [notice, setNotice] = useState(null)
  const detailPanelRef = useRef(null)

  const listRequestKey = JSON.stringify({
    page,
    limit: PAGE_SIZE,
    search,
    statusFilter,
    reloadCount,
  })
  const hasCurrentListRequest = listState?.key === listRequestKey
  const isListLoading = !hasCurrentListRequest
    || listState.status === 'loading'
  const listError = hasCurrentListRequest && listState.status === 'error'
    ? listState.error
    : null
  const trainers = hasCurrentListRequest && listState.status === 'success'
    ? listState.trainers
    : []
  const pagination = hasCurrentListRequest && listState.status === 'success'
    ? listState.pagination
    : null
  const detailsRequestKey = selectedTrainerId
    ? `${selectedTrainerId}:${detailsReloadCount}`
    : ''
  const hasCurrentDetailsRequest = detailsState?.key === detailsRequestKey
  const isDetailsLoading = Boolean(selectedTrainerId)
    && (!hasCurrentDetailsRequest || detailsState.status === 'loading')
  const detailsError = hasCurrentDetailsRequest
    && detailsState.status === 'error'
    ? detailsState.error
    : null
  const selectedTrainer = hasCurrentDetailsRequest
    && detailsState.status === 'success'
    ? detailsState.trainer
    : null
  const isSearching = searchInput.trim() !== search
  const hasFilters = Boolean(searchInput.trim() || search)
    || statusFilter !== 'all'

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    const controller = new AbortController()
    const requestKey = listRequestKey

    getTrainers(
      {
        page,
        limit: PAGE_SIZE,
        search,
        status: statusFilter,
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

        setListState({
          key: requestKey,
          status: 'success',
          trainers: result.trainers,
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
    statusFilter,
    reloadCount,
    listRequestKey,
  ])

  useEffect(() => {
    if (!selectedTrainerId) {
      return undefined
    }

    const controller = new AbortController()
    const requestKey = detailsRequestKey

    getTrainerDetails(selectedTrainerId, { signal: controller.signal })
      .then(({ trainer }) => {
        if (!controller.signal.aborted) {
          setDetailsState({
            key: requestKey,
            status: 'success',
            trainer,
            error: null,
          })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDetailsState({
            key: requestKey,
            status: 'error',
            trainer: null,
            error,
          })
        }
      })

    return () => controller.abort()
  }, [selectedTrainerId, detailsReloadCount, detailsRequestKey])

  useEffect(() => {
    if (selectedTrainerId) {
      detailPanelRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [selectedTrainerId])

  useEffect(() => {
    if (!editorMode && !confirmationTrainer) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [editorMode, confirmationTrainer])

  const openCreateEditor = () => {
    setNotice(null)
    setEditorMode('create')
    setEditingTrainerId('')
    setForm(EMPTY_FORM)
    setFormErrors({})
    setFormError('')
    setFormErrorStatus(null)
  }

  const openEditEditor = (trainer) => {
    setNotice(null)
    setEditorMode('edit')
    setEditingTrainerId(trainer.id)
    setForm(getTrainerForm(trainer))
    setFormErrors({})
    setFormError('')
    setFormErrorStatus(null)
  }

  const closeEditor = () => {
    if (!isSaving) {
      setEditorMode(null)
      setEditingTrainerId('')
    }
  }

  useModalAccessibility(
    Boolean(editorMode),
    editorDialogRef,
    closeEditor,
  )
  useModalAccessibility(
    Boolean(confirmationTrainer),
    confirmationDialogRef,
    () => {
      if (!isUpdatingStatus) {
        setConfirmationTrainer(null)
      }
    },
  )

  const handleFormChange = (event) => {
    const { name, value } = event.target

    setForm((current) => ({ ...current, [name]: value }))
    setFormErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
    setFormErrorStatus(null)
  }

  const handleSaveTrainer = async (event) => {
    event.preventDefault()

    const validationErrors = validateTrainerForm(form)
    setFormErrors(validationErrors)
    setFormError('')
    setFormErrorStatus(null)
    setNotice(null)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    setIsSaving(true)

    try {
      const payload = getTrainerPayload(form)

      if (editorMode === 'create') {
        const { trainer } = await createTrainer(payload)
        setNotice({
          type: 'success',
          message: `${trainer.name} was added to the trainer roster.`,
        })
        setPage(1)
        setReloadCount((current) => current + 1)
      } else {
        const { trainer } = await updateTrainer(editingTrainerId, payload)
        setNotice({
          type: 'success',
          message: `${trainer.name}'s profile was updated.`,
        })
        setReloadCount((current) => current + 1)
        if (selectedTrainerId === trainer.id) {
          setDetailsReloadCount((current) => current + 1)
        }
      }

      setEditorMode(null)
      setEditingTrainerId('')
    } catch (error) {
      setFormErrors(getTrainerFieldErrors(error))
      setFormError(getTrainerErrorMessage(error, 'mutation'))
      setFormErrorStatus(error?.statusCode ?? null)
    } finally {
      setIsSaving(false)
    }
  }

  const requestStatusChange = (trainer) => {
    setStatusError(null)
    setConfirmationTrainer(trainer)
  }

  const confirmStatusChange = async () => {
    if (!confirmationTrainer || isUpdatingStatus) {
      return
    }

    setIsUpdatingStatus(true)
    setStatusError(null)

    try {
      const { trainer } = await updateTrainerStatus(
        confirmationTrainer.id,
        !confirmationTrainer.isActive,
      )
      setNotice({
        type: 'success',
        message: `${trainer.name} is now ${trainer.isActive ? 'active' : 'inactive'}.`,
      })
      setConfirmationTrainer(null)
      setReloadCount((current) => current + 1)
      if (selectedTrainerId === trainer.id) {
        const hiddenByCurrentFilter = (
          statusFilter === 'active' && !trainer.isActive
        ) || (
          statusFilter === 'inactive' && trainer.isActive
        )

        if (hiddenByCurrentFilter) {
          setSelectedTrainerId('')
        } else {
          setDetailsReloadCount((current) => current + 1)
        }
      }
    } catch (error) {
      setStatusError({
        message: getTrainerErrorMessage(error, 'mutation'),
        statusCode: error?.statusCode ?? null,
      })
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const selectTrainer = (trainerId) => {
    setSelectedTrainerId(trainerId)
    setDetailsReloadCount((current) => current + 1)
  }

  const retryList = () => setReloadCount((current) => current + 1)
  const retryDetails = () => setDetailsReloadCount((current) => current + 1)
  const changePage = (nextPage) => {
    setSelectedTrainerId('')
    setPage(nextPage)
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('all')
    setSelectedTrainerId('')
    setPage(1)
  }

  const statusRequestId = confirmationTrainer?.id

  return (
    <section
      aria-labelledby="owner-trainer-title"
      className="owner-trainer-page"
    >
      <header className="owner-trainer-page__header">
        <div className="owner-trainer-page__heading">
          <span className="owner-trainer-eyebrow">Coaching roster</span>
          <h1 id="owner-trainer-title">Trainer Management</h1>
          <p>Manage trainer profiles, specializations, and availability notes.</p>
        </div>
        <div className="owner-trainer-page__header-actions">
          <div
            aria-live="polite"
            className="owner-trainer-count"
            aria-label={pagination
              ? `${pagination.total} trainers match the current filters`
              : 'Trainer count loading'}
          >
            <strong>{pagination?.total ?? (isListLoading ? '—' : 0)}</strong>
            <span>
              {pagination?.total === 1 ? 'matching trainer' : 'matching trainers'}
            </span>
          </div>
          <Button onClick={openCreateEditor}>
            <Plus aria-hidden="true" size={17} />
            Add trainer
          </Button>
        </div>
      </header>

      {notice ? (
        <div
          className={`owner-trainer-notice owner-trainer-notice--${notice.type}`}
          role={notice.type === 'error' ? 'alert' : 'status'}
        >
          <span>{notice.message}</span>
          {notice.statusCode === 401 ? (
            <Link className="owner-trainer-text-link" to={ROUTES.login}>
              Sign in again
            </Link>
          ) : null}
          {notice.statusCode === 403 ? (
            <Link className="owner-trainer-text-link" to={ROUTES.accessDenied}>
              View access details
            </Link>
          ) : null}
          <button
            aria-label="Dismiss message"
            className="owner-trainer-icon-button"
            onClick={() => setNotice(null)}
            type="button"
          >
            <X aria-hidden="true" size={17} />
          </button>
        </div>
      ) : null}

      <Card as="section" className="owner-trainer-directory">
        <div className="owner-trainer-directory__heading">
          <div>
            <span className="owner-trainer-eyebrow">Trainer directory</span>
            <h2>Gym trainers</h2>
          </div>
          {isSearching ? (
            <span aria-live="polite" className="owner-trainer-search-pending">
              Updating search…
            </span>
          ) : null}
        </div>

        <div className="owner-trainer-filters">
          <label className="owner-trainer-search">
            <span>Search trainers</span>
            <span className="owner-trainer-search__control">
              <Search aria-hidden="true" size={18} />
              <input
                autoComplete="off"
                maxLength={100}
                onChange={(event) => {
                  setSearchInput(event.target.value)
                  setPage(1)
                  setSelectedTrainerId('')
                }}
                placeholder="Search name, email, phone or specialization"
                type="search"
                value={searchInput}
              />
            </span>
          </label>
          <label>
            <span>Trainer status</span>
            <select
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
                setSelectedTrainerId('')
              }}
              value={statusFilter}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>

        {isListLoading ? (
          <LoadingState />
        ) : listError ? (
          <RequestError error={listError} onRetry={retryList} scope="list" />
        ) : trainers.length === 0 ? (
          <EmptyState
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
            onCreate={openCreateEditor}
          />
        ) : (
          <div className="owner-trainer-grid">
            {trainers.map((trainer) => (
              <TrainerCard
                isSelected={selectedTrainerId === trainer.id}
                isStatusUpdating={isUpdatingStatus && statusRequestId === trainer.id}
                key={trainer.id}
                onEdit={openEditEditor}
                onRequestStatusChange={requestStatusChange}
                onView={selectTrainer}
                trainer={trainer}
              />
            ))}
          </div>
        )}

        {!isListLoading && !listError ? (
          <Pagination
            isLoading={isListLoading}
            onPageChange={changePage}
            page={page}
            pagination={pagination}
          />
        ) : null}
      </Card>

      <Card
        as="section"
        className="owner-trainer-detail-panel"
        ref={detailPanelRef}
      >
        {selectedTrainerId && isDetailsLoading ? (
          <LoadingState label="Loading trainer profile…" />
        ) : detailsError ? (
          <RequestError
            error={detailsError}
            onRetry={retryDetails}
            scope="detail"
          />
        ) : selectedTrainer ? (
          <TrainerDetails
            isStatusUpdating={
              isUpdatingStatus && statusRequestId === selectedTrainer.id
            }
            onEdit={openEditEditor}
            onRequestStatusChange={requestStatusChange}
            trainer={selectedTrainer}
          />
        ) : (
          <div className="owner-trainer-detail-placeholder">
            <span aria-hidden="true" className="owner-trainer-empty__icon">
              <Eye size={21} />
            </span>
            <h2>Trainer profile</h2>
            <p>Select a trainer from the directory to view their profile.</p>
          </div>
        )}
      </Card>

      {editorMode ? (
        <div
          className="owner-trainer-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEditor()
            }
          }}
          role="presentation"
        >
          <section
            aria-labelledby="owner-trainer-modal-title"
            aria-modal="true"
            className="owner-trainer-modal"
            ref={editorDialogRef}
            role="dialog"
          >
            <header className="owner-trainer-modal__header">
              <div>
                <span className="owner-trainer-eyebrow">Coaching staff</span>
                <h2 id="owner-trainer-modal-title">
                  {editorMode === 'create' ? 'Add new trainer' : 'Edit trainer profile'}
                </h2>
              </div>
              <button
                aria-label="Close trainer form"
                className="owner-trainer-icon-button"
                disabled={isSaving}
                onClick={closeEditor}
                type="button"
              >
                <X aria-hidden="true" size={19} />
              </button>
            </header>

            <form
              className="owner-trainer-form"
              noValidate
              onSubmit={handleSaveTrainer}
            >
              {formError ? (
                <div className="owner-trainer-form__error" role="alert">
                  <AlertCircle aria-hidden="true" size={18} />
                  <span>{formError}</span>
                  {formErrorStatus === 401 ? (
                    <Link className="owner-trainer-text-link" to={ROUTES.login}>
                      Sign in again
                    </Link>
                  ) : null}
                  {formErrorStatus === 403 ? (
                    <Link
                      className="owner-trainer-text-link"
                      to={ROUTES.accessDenied}
                    >
                      View access details
                    </Link>
                  ) : null}
                </div>
              ) : null}

              <div className="owner-trainer-form__section">
                <span className="owner-trainer-eyebrow">Personal information</span>
                <div className="owner-trainer-form__grid">
                  <label className="owner-trainer-field">
                    <span>Full name <b aria-hidden="true">*</b></span>
                    <input
                      aria-invalid={Boolean(formErrors.name)}
                      autoComplete="name"
                      disabled={isSaving}
                      maxLength={100}
                      name="name"
                      onChange={handleFormChange}
                      required
                      value={form.name}
                    />
                    {formErrors.name ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.name}
                      </small>
                    ) : null}
                  </label>
                  <label className="owner-trainer-field">
                    <span>Email <b aria-hidden="true">*</b></span>
                    <input
                      aria-invalid={Boolean(formErrors.email)}
                      autoComplete="email"
                      disabled={isSaving}
                      maxLength={254}
                      name="email"
                      onChange={handleFormChange}
                      required
                      type="email"
                      value={form.email}
                    />
                    {formErrors.email ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.email}
                      </small>
                    ) : null}
                  </label>
                  <label className="owner-trainer-field">
                    <span>Phone number <b aria-hidden="true">*</b></span>
                    <input
                      aria-invalid={Boolean(formErrors.phone)}
                      autoComplete="tel"
                      disabled={isSaving}
                      maxLength={20}
                      name="phone"
                      onChange={handleFormChange}
                      required
                      type="tel"
                      value={form.phone}
                    />
                    {formErrors.phone ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.phone}
                      </small>
                    ) : null}
                  </label>
                  <ImageUploadField
                    className="owner-trainer-field"
                    context="trainer"
                    disabled={isSaving}
                    error={formErrors.profileImage}
                    help="Use an HTTPS URL or existing /uploads path. Save the trainer to apply the uploaded image."
                    id="trainer-profile-image"
                    label="Profile image URL"
                    onChange={(value) => {
                      setForm((current) => ({ ...current, profileImage: value }))
                      setFormErrors((current) => ({
                        ...current,
                        profileImage: undefined,
                      }))
                    }}
                    resourceId={editingTrainerId || undefined}
                    value={form.profileImage}
                  />
                </div>
              </div>

              <div className="owner-trainer-form__section">
                <span className="owner-trainer-eyebrow">
                  Professional information
                </span>
                <div className="owner-trainer-form__grid">
                  <label className="owner-trainer-field">
                    <span>Specialization <b aria-hidden="true">*</b></span>
                    <input
                      aria-invalid={Boolean(formErrors.specialization)}
                      disabled={isSaving}
                      maxLength={150}
                      name="specialization"
                      onChange={handleFormChange}
                      required
                      value={form.specialization}
                    />
                    {formErrors.specialization ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.specialization}
                      </small>
                    ) : null}
                  </label>
                  <label className="owner-trainer-field">
                    <span>Years of experience <b aria-hidden="true">*</b></span>
                    <input
                      aria-invalid={Boolean(formErrors.experience)}
                      disabled={isSaving}
                      min="0"
                      name="experience"
                      onChange={handleFormChange}
                      required
                      step="1"
                      type="number"
                      value={form.experience}
                    />
                    {formErrors.experience ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.experience}
                      </small>
                    ) : null}
                  </label>
                  <label className="owner-trainer-field owner-trainer-field--wide">
                    <span>Availability notes</span>
                    <input
                      aria-invalid={Boolean(formErrors.availability)}
                      disabled={isSaving}
                      maxLength={500}
                      name="availability"
                      onChange={handleFormChange}
                      placeholder="e.g. Weekdays, 6:00 AM–2:00 PM"
                      value={form.availability}
                    />
                    {formErrors.availability ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.availability}
                      </small>
                    ) : null}
                  </label>
                  <label className="owner-trainer-field owner-trainer-field--wide">
                    <span>Professional bio</span>
                    <textarea
                      aria-invalid={Boolean(formErrors.bio)}
                      disabled={isSaving}
                      maxLength={2000}
                      name="bio"
                      onChange={handleFormChange}
                      rows={4}
                      value={form.bio}
                    />
                    {formErrors.bio ? (
                      <small className="owner-trainer-field__error">
                        {formErrors.bio}
                      </small>
                    ) : null}
                  </label>
                </div>
              </div>

              <footer className="owner-trainer-form__actions">
                <Button
                  disabled={isSaving}
                  onClick={closeEditor}
                  type="button"
                  variant="secondary"
                >
                  Cancel
                </Button>
                <Button disabled={isSaving} type="submit">
                  {isSaving ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="owner-trainer-spinner"
                      size={16}
                    />
                  ) : (
                    <Check aria-hidden="true" size={16} />
                  )}
                  {isSaving
                    ? 'Saving…'
                    : editorMode === 'create'
                      ? 'Create trainer'
                      : 'Save changes'}
                </Button>
              </footer>
            </form>
          </section>
        </div>
      ) : null}

      {confirmationTrainer ? (
        <div
          className="owner-trainer-modal-backdrop owner-trainer-modal-backdrop--confirm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget
              && !isUpdatingStatus
            ) {
              setConfirmationTrainer(null)
            }
          }}
          role="presentation"
        >
          <section
            aria-labelledby="owner-trainer-confirm-title"
            aria-modal="true"
            className="owner-trainer-confirm"
            ref={confirmationDialogRef}
            role="alertdialog"
          >
            <span className="owner-trainer-eyebrow">Confirm status change</span>
            <h2 id="owner-trainer-confirm-title">
              {confirmationTrainer.isActive ? 'Deactivate trainer?' : 'Activate trainer?'}
            </h2>
            <p>
              {confirmationTrainer.isActive
                ? `${confirmationTrainer.name} will be marked inactive. Their profile will remain in the trainer records.`
                : `${confirmationTrainer.name} will be marked active in the trainer roster.`}
            </p>
            {statusError ? (
              <div className="owner-trainer-form__error" role="alert">
                <AlertCircle aria-hidden="true" size={18} />
                <span>{statusError.message}</span>
                {statusError.statusCode === 401 ? (
                  <Link className="owner-trainer-text-link" to={ROUTES.login}>
                    Sign in again
                  </Link>
                ) : null}
                {statusError.statusCode === 403 ? (
                  <Link
                    className="owner-trainer-text-link"
                    to={ROUTES.accessDenied}
                  >
                    View access details
                  </Link>
                ) : null}
              </div>
            ) : null}
            <div className="owner-trainer-form__actions">
              <Button
                disabled={isUpdatingStatus}
                onClick={() => setConfirmationTrainer(null)}
                type="button"
                variant="secondary"
              >
                Cancel
              </Button>
              <Button
                disabled={isUpdatingStatus}
                onClick={confirmStatusChange}
                type="button"
                variant={confirmationTrainer.isActive ? 'danger' : 'primary'}
              >
                {isUpdatingStatus ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="owner-trainer-spinner"
                    size={16}
                  />
                ) : null}
                {isUpdatingStatus
                  ? 'Updating…'
                  : confirmationTrainer.isActive
                    ? 'Deactivate'
                    : 'Activate'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  )
}

export default TrainerManagementPage
