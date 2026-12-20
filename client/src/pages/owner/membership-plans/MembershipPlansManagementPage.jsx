import { isPayablePrice } from '../../../utils/price'
import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../../components/ui/Button'
import Card from '../../../components/ui/Card'
import StatusBadge from '../../../components/ui/StatusBadge'
import {
  createMembershipPlan,
  getMembershipPlanDetails,
  getMembershipPlans,
  updateMembershipPlan,
} from '../../../services/membershipPlans.service'
import {
  getMembershipPlanErrorMessage,
  getMembershipPlanFieldErrors,
  isHistoricalMembershipPlanConflict,
} from '../../../services/membershipPlansApiContract'
import { ROUTES } from '../../../routes/routeConfig'
import useModalAccessibility from '../../../hooks/useModalAccessibility'
import './MembershipPlansManagementPage.css'

const PAGE_SIZE = 12
const EMPTY_FORM = {
  name: '',
  description: '',
  duration: '',
  price: '',
  features: '',
  isActive: true,
}

const mapPlanToForm = (plan) => ({
  name: plan.name,
  description: plan.description ?? '',
  duration: String(plan.duration),
  price: String(plan.price),
  features: plan.features.join('\n'),
  isActive: plan.isActive,
})

const validatePlanForm = (form) => {
  const errors = {}
  const name = form.name.trim()
  const description = form.description.trim()
  const duration = Number(form.duration)
  const price = Number(form.price)
  const features = form.features
    .split('\n')
    .map((feature) => feature.trim())
    .filter(Boolean)

  if (!name || name.length > 100) {
    errors.name = 'Enter a plan name between 1 and 100 characters.'
  }

  if (description.length > 1000) {
    errors.description = 'Description must be 1,000 characters or fewer.'
  }

  if (
    !form.duration.trim()
    || !Number.isSafeInteger(duration)
    || duration < 1
  ) {
    errors.duration = 'Enter a positive whole number of days.'
  }

  if (!form.price.trim() || !isPayablePrice(price)) {
    errors.price = 'Enter a positive price with at most two decimal places.'
  }

  if (features.length > 50) {
    errors.features = 'A plan can include no more than 50 features.'
  } else if (features.some((feature) => feature.length > 200)) {
    errors.features = 'Each feature must be 200 characters or fewer.'
  }

  return errors
}

const getPlanPayload = (form) => ({
  name: form.name.trim(),
  description: form.description.trim(),
  duration: Number(form.duration),
  price: Number(form.price),
  features: form.features
    .split('\n')
    .map((feature) => feature.trim())
    .filter(Boolean),
  isActive: form.isActive,
})

const formatPrice = (price) => price.toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function MembershipPlansManagementPage() {
  const editorDialogRef = useRef(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [reloadCount, setReloadCount] = useState(0)
  const [listState, setListState] = useState({
    key: null,
    data: null,
    error: null,
  })
  const [editorMode, setEditorMode] = useState(null)
  const [editingPlanId, setEditingPlanId] = useState(null)
  const [editorRetryCount, setEditorRetryCount] = useState(0)
  const [detailsState, setDetailsState] = useState({
    loading: false,
    plan: null,
    error: null,
  })
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [formErrorStatus, setFormErrorStatus] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isHistoricalConflict, setIsHistoricalConflict] = useState(false)
  const [updatingAvailabilityId, setUpdatingAvailabilityId] = useState(null)
  const [notice, setNotice] = useState(null)
  const requestKey = `${page}|${search}|${availabilityFilter}|${reloadCount}`

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
    }, 300)

    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const isActive = availabilityFilter === 'all'
      ? undefined
      : availabilityFilter === 'true'

    getMembershipPlans(
      { page, limit: PAGE_SIZE, search, isActive },
      { signal: controller.signal },
    )
      .then((data) => {
        if (active) {
          setListState({ key: requestKey, data, error: null })
          setPage((current) =>
            current > Math.max(data.pagination.totalPages, 1)
              ? Math.max(data.pagination.totalPages, 1)
              : current
          )
        }
      })
      .catch((error) => {
        if (active && error?.code !== 'ERR_CANCELED') {
          setListState({ key: requestKey, data: null, error })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [page, search, availabilityFilter, reloadCount, requestKey])

  useEffect(() => {
    if (editorMode !== 'edit' || !editingPlanId) {
      return undefined
    }

    const controller = new AbortController()
    let active = true

    getMembershipPlanDetails(editingPlanId, { signal: controller.signal })
      .then(({ plan: detailPlan }) => {
        if (active) {
          setDetailsState({ loading: false, plan: detailPlan, error: null })
          setForm(mapPlanToForm(detailPlan))
        }
      })
      .catch((error) => {
        if (active && error?.code !== 'ERR_CANCELED') {
          setDetailsState({ loading: false, plan: null, error })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [editorMode, editingPlanId, editorRetryCount])

  useEffect(() => {
    if (!editorMode) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) {
        setEditorMode(null)
        setEditingPlanId(null)
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [editorMode, isSaving])

  const openCreateEditor = () => {
    setNotice(null)
    setEditorMode('create')
    setEditingPlanId(null)
    setForm(EMPTY_FORM)
    setFormErrors({})
    setFormError('')
    setFormErrorStatus(null)
    setIsHistoricalConflict(false)
  }

  const openEditEditor = (planId) => {
    setNotice(null)
    setEditorMode('edit')
    setEditingPlanId(planId)
    setDetailsState({ loading: true, plan: null, error: null })
    setEditorRetryCount((current) => current + 1)
    setForm(EMPTY_FORM)
    setFormErrors({})
    setFormError('')
    setFormErrorStatus(null)
    setIsHistoricalConflict(false)
  }

  const closeEditor = () => {
    if (!isSaving) {
      setEditorMode(null)
      setEditingPlanId(null)
    }
  }

  useModalAccessibility(Boolean(editorMode), editorDialogRef, closeEditor)

  const handleFormChange = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: name === 'isActive' ? value === 'true' : value,
    }))
    setFormErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
    setFormErrorStatus(null)
  }

  const handleSavePlan = async (event) => {
    event.preventDefault()
    const validationErrors = validatePlanForm(form)

    setFormErrors(validationErrors)
    setFormError('')
    setFormErrorStatus(null)
    setNotice(null)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    setIsSaving(true)

    try {
      const payload = isHistoricalConflict
        ? { isActive: form.isActive }
        : getPlanPayload(form)

      if (editorMode === 'create') {
        await createMembershipPlan(payload)
        setNotice({ type: 'success', message: 'Membership plan created.' })
        setPage(1)
        setReloadCount((current) => current + 1)
      } else {
        await updateMembershipPlan(editingPlanId, payload)
        setNotice({ type: 'success', message: 'Membership plan updated.' })
        setReloadCount((current) => current + 1)
      }

      setEditorMode(null)
      setEditingPlanId(null)
    } catch (error) {
      const fieldErrors = getMembershipPlanFieldErrors(error)
      setFormErrors(fieldErrors)
      setFormError(
        getMembershipPlanErrorMessage(
          error,
          editorMode === 'edit' ? 'detail' : 'mutation',
        ),
      )
      setFormErrorStatus(error?.statusCode ?? null)

      if (editorMode === 'edit' && isHistoricalMembershipPlanConflict(error)) {
        setIsHistoricalConflict(true)
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleAvailabilityChange = async (plan) => {
    setUpdatingAvailabilityId(plan.id)
    setNotice(null)

    try {
      const { plan: updatedPlan } = await updateMembershipPlan(plan.id, {
        isActive: !plan.isActive,
      })
      setNotice({
        type: 'success',
        message: `${updatedPlan.name} is now ${updatedPlan.isActive ? 'available' : 'unavailable'}.`,
      })
      setReloadCount((current) => current + 1)
    } catch (error) {
      setNotice({
        type: 'error',
        message: getMembershipPlanErrorMessage(error, 'detail'),
        statusCode: error?.statusCode,
      })
    } finally {
      setUpdatingAvailabilityId(null)
    }
  }

  const isListLoading = listState.key !== requestKey
  const listError = isListLoading ? null : listState.error
  const planData = isListLoading ? null : listState.data
  const plans = planData?.plans ?? []
  const pagination = planData?.pagination
  const totalPages = Math.max(pagination?.totalPages ?? 0, 1)
  const canRetryList = listError?.statusCode !== 401
    && listError?.statusCode !== 403
  const isSearching = searchInput.trim() !== search

  return (
    <section className="owner-plan-page" aria-labelledby="owner-plan-title">
      <header className="owner-plan-page__header">
        <div className="owner-plan-page__heading">
          <span className="owner-plan-eyebrow">Owner workspace</span>
          <h1 id="owner-plan-title">Membership Plans</h1>
          <p>Manage the plans available for your gym.</p>
        </div>
        <div className="owner-plan-page__header-actions">
          <div className="owner-plan-count" aria-live="polite">
            <strong>{pagination?.total ?? (isListLoading ? '—' : 0)}</strong>
            <span>
              {pagination?.total === 1 ? 'matching plan' : 'matching plans'}
            </span>
          </div>
          <Button onClick={openCreateEditor}>
            <Plus size={17} aria-hidden="true" />
            Add plan
          </Button>
        </div>
      </header>

      <div className="owner-plan-public-notice" role="note">
        <AlertCircle size={18} aria-hidden="true" />
        <p>
          Publish an available plan in Website Content to offer it for checkout.
        </p>
      </div>

      {notice ? (
        <div
          className={`owner-plan-notice owner-plan-notice--${notice.type}`}
          role={notice.type === 'error' ? 'alert' : 'status'}
        >
          <span>{notice.message}</span>
          {notice.statusCode === 401 ? (
            <Link className="owner-plan-text-link" to={ROUTES.login}>
              Sign in again
            </Link>
          ) : null}
          {notice.statusCode === 403 ? (
            <Link className="owner-plan-text-link" to={ROUTES.accessDenied}>
              View access details
            </Link>
          ) : null}
          <button
            aria-label="Dismiss message"
            className="owner-plan-icon-button"
            onClick={() => setNotice(null)}
            type="button"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <Card className="owner-plan-catalog">
        <div className="owner-plan-catalog__heading">
          <div>
            <span className="owner-plan-eyebrow">Plan catalog</span>
            <h2>Gym membership plans</h2>
          </div>
          {isSearching ? (
            <span className="owner-plan-search-pending" aria-live="polite">
              Updating results…
            </span>
          ) : null}
        </div>

        <div className="owner-plan-filters">
          <label className="owner-plan-search">
            <span>Search plans</span>
            <span className="owner-plan-search__control">
              <Search size={18} aria-hidden="true" />
              <input
                autoComplete="off"
                maxLength={100}
                onChange={(event) => {
                  setSearchInput(event.target.value)
                  setPage(1)
                }}
                placeholder="Search name or description"
                type="search"
                value={searchInput}
              />
            </span>
          </label>

          <label>
            <span>Availability</span>
            <select
              onChange={(event) => {
                setAvailabilityFilter(event.target.value)
                setPage(1)
              }}
              value={availabilityFilter}
            >
              <option value="all">All plans</option>
              <option value="true">Available</option>
              <option value="false">Unavailable</option>
            </select>
          </label>
        </div>

        {isListLoading ? (
          <div className="owner-plan-state" role="status" aria-live="polite">
            <LoaderCircle className="owner-plan-spinner" size={25} aria-hidden="true" />
            <span>Loading membership plans…</span>
          </div>
        ) : listError ? (
          <div className="owner-plan-state owner-plan-state--error" role="alert">
            <AlertCircle size={24} aria-hidden="true" />
            <p>{getMembershipPlanErrorMessage(listError)}</p>
            {listError.statusCode === 401 ? (
              <Link className="owner-plan-text-link" to={ROUTES.login}>
                Sign in again
              </Link>
            ) : null}
            {listError.statusCode === 403 ? (
              <Link className="owner-plan-text-link" to={ROUTES.accessDenied}>
                View access details
              </Link>
            ) : null}
            {canRetryList ? (
              <Button
                onClick={() => setReloadCount((current) => current + 1)}
                variant="secondary"
              >
                Retry
              </Button>
            ) : null}
          </div>
        ) : plans.length === 0 ? (
          <div className="owner-plan-state">
            <h3>No membership plans found</h3>
            <p>
              {search || availabilityFilter !== 'all'
                ? 'Try another search or availability filter.'
                : 'Create a plan to start building your gym catalog.'}
            </p>
            {!search && availabilityFilter === 'all' ? (
              <Button onClick={openCreateEditor}>
                <Plus size={17} aria-hidden="true" />
                Create a plan
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="owner-plan-grid">
            {plans.map((plan) => {
              const isUpdating = updatingAvailabilityId === plan.id

              return (
                <Card
                  as="article"
                  className={`owner-plan-card${plan.isActive ? '' : ' owner-plan-card--unavailable'}`}
                  key={plan.id}
                >
                  <div className="owner-plan-card__content">
                    <div className="owner-plan-card__status">
                      <StatusBadge tone={plan.isActive ? 'primary' : 'neutral'}>
                        {plan.isActive ? 'Available' : 'Unavailable'}
                      </StatusBadge>
                    </div>
                    <div className="owner-plan-card__details">
                      <h3>{plan.name}</h3>
                      {plan.description ? <p>{plan.description}</p> : null}
                      <div className="owner-plan-card__price">
                        <strong>{formatPrice(plan.price)}</strong>
                        <span>
                          / {plan.duration} {plan.duration === 1 ? 'day' : 'days'}
                        </span>
                      </div>
                    </div>
                    <div className="owner-plan-card__features">
                      <span className="owner-plan-card__features-label">
                        Included features
                      </span>
                      {plan.features.length > 0 ? (
                        <ul>
                          {plan.features.map((feature, index) => (
                            <li key={`${plan.id}-${index}`}>
                              <Check size={16} aria-hidden="true" />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>No features listed.</p>
                      )}
                    </div>
                  </div>

                  <div className="owner-plan-card__actions">
                    <Button
                      aria-label={`${plan.isActive ? 'Make unavailable' : 'Make available'}: ${plan.name}`}
                      disabled={isUpdating}
                      onClick={() => handleAvailabilityChange(plan)}
                      variant="secondary"
                    >
                      {isUpdating ? (
                        <LoaderCircle
                          className="owner-plan-spinner"
                          size={16}
                          aria-hidden="true"
                        />
                      ) : null}
                      {plan.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <Button
                      aria-label={`Edit ${plan.name}`}
                      disabled={isUpdating}
                      onClick={() => openEditEditor(plan.id)}
                      variant="ghost"
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit plan
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        {!isListLoading && !listError && pagination?.total > 0 ? (
          <nav className="owner-plan-pagination" aria-label="Membership plan pages">
            <span>
              Page {pagination.page} of {totalPages}
            </span>
            <div>
              <Button
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                variant="secondary"
              >
                <ChevronLeft size={17} aria-hidden="true" />
                Previous
              </Button>
              <Button
                aria-label="Next page"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                variant="secondary"
              >
                Next
                <ChevronRight size={17} aria-hidden="true" />
              </Button>
            </div>
          </nav>
        ) : null}
      </Card>

      {editorMode ? (
        <div
          className="owner-plan-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEditor()
            }
          }}
          role="presentation"
        >
          <section
            aria-labelledby="owner-plan-modal-title"
            aria-modal="true"
            className="owner-plan-modal"
            ref={editorDialogRef}
            role="dialog"
          >
            <header className="owner-plan-modal__header">
              <div>
                <span className="owner-plan-eyebrow">
                  {editorMode === 'create' ? 'New catalog entry' : 'Plan settings'}
                </span>
                <h2 id="owner-plan-modal-title">
                  {editorMode === 'create' ? 'Add membership plan' : 'Edit membership plan'}
                </h2>
              </div>
              <button
                aria-label="Close plan form"
                className="owner-plan-icon-button"
                disabled={isSaving}
                onClick={closeEditor}
                type="button"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            {editorMode === 'edit' && detailsState.loading ? (
              <div className="owner-plan-state owner-plan-modal__loading" role="status">
                <LoaderCircle className="owner-plan-spinner" size={24} aria-hidden="true" />
                <span>Loading plan details…</span>
              </div>
            ) : editorMode === 'edit' && detailsState.error ? (
              <div className="owner-plan-state owner-plan-state--error" role="alert">
                <p>{getMembershipPlanErrorMessage(detailsState.error, 'detail')}</p>
                {detailsState.error.statusCode === 401 ? (
                  <Link className="owner-plan-text-link" to={ROUTES.login}>
                    Sign in again
                  </Link>
                ) : null}
                {detailsState.error.statusCode === 403 ? (
                  <Link className="owner-plan-text-link" to={ROUTES.accessDenied}>
                    View access details
                  </Link>
                ) : null}
                {detailsState.error.statusCode !== 401
                && detailsState.error.statusCode !== 403 ? (
                  <Button
                    onClick={() => {
                      setDetailsState({ loading: true, plan: null, error: null })
                      setEditorRetryCount((current) => current + 1)
                    }}
                    variant="secondary"
                  >
                    Retry
                  </Button>
                ) : null}
              </div>
            ) : (
              <form className="owner-plan-form" onSubmit={handleSavePlan} noValidate>
                {formError ? (
                  <div className="owner-plan-form__error" role="alert">
                    <AlertCircle size={18} aria-hidden="true" />
                    <span>{formError}</span>
                    {formErrorStatus === 401 ? (
                      <Link className="owner-plan-text-link" to={ROUTES.login}>
                        Sign in again
                      </Link>
                    ) : null}
                    {formErrorStatus === 403 ? (
                      <Link className="owner-plan-text-link" to={ROUTES.accessDenied}>
                        View access details
                      </Link>
                    ) : null}
                  </div>
                ) : null}
                {isHistoricalConflict ? (
                  <p className="owner-plan-form__locked-note" role="status">
                    Existing memberships reference this plan. Only availability
                    can now be changed; historical plan details are locked.
                  </p>
                ) : null}

                <label className="owner-plan-field">
                  <span>Plan name <span aria-hidden="true">*</span></span>
                  <input
                    aria-invalid={Boolean(formErrors.name)}
                    autoComplete="off"
                    disabled={isSaving || isHistoricalConflict}
                    maxLength={100}
                    name="name"
                    onChange={handleFormChange}
                    value={form.name}
                  />
                  {formErrors.name ? (
                    <small className="owner-plan-field__error">{formErrors.name}</small>
                  ) : null}
                </label>

                <label className="owner-plan-field">
                  <span>Description</span>
                  <textarea
                    aria-invalid={Boolean(formErrors.description)}
                    disabled={isSaving || isHistoricalConflict}
                    maxLength={1000}
                    name="description"
                    onChange={handleFormChange}
                    rows={3}
                    value={form.description}
                  />
                  {formErrors.description ? (
                    <small className="owner-plan-field__error">{formErrors.description}</small>
                  ) : null}
                </label>

                <div className="owner-plan-form__row">
                  <label className="owner-plan-field">
                    <span>Duration (days) <span aria-hidden="true">*</span></span>
                    <input
                      aria-invalid={Boolean(formErrors.duration)}
                      disabled={isSaving || isHistoricalConflict}
                      min="1"
                      name="duration"
                      onChange={handleFormChange}
                      step="1"
                      type="number"
                      value={form.duration}
                    />
                    {formErrors.duration ? (
                      <small className="owner-plan-field__error">{formErrors.duration}</small>
                    ) : null}
                  </label>
                  <label className="owner-plan-field">
                    <span>Price <span aria-hidden="true">*</span></span>
                    <input
                      aria-invalid={Boolean(formErrors.price)}
                      disabled={isSaving || isHistoricalConflict}
                      min="0.01"
                      name="price"
                      onChange={handleFormChange}
                      step="0.01"
                      type="number"
                      value={form.price}
                    />
                    {formErrors.price ? (
                      <small className="owner-plan-field__error">{formErrors.price}</small>
                    ) : null}
                  </label>
                </div>

                <label className="owner-plan-field">
                  <span>Features</span>
                  <textarea
                    aria-invalid={Boolean(formErrors.features)}
                    disabled={isSaving || isHistoricalConflict}
                    name="features"
                    onChange={handleFormChange}
                    placeholder="One feature per line"
                    rows={4}
                    value={form.features}
                  />
                  <small>
                    Optional; up to 50 entries, each no more than 200 characters.
                  </small>
                  {formErrors.features ? (
                    <small className="owner-plan-field__error">{formErrors.features}</small>
                  ) : null}
                </label>

                <label className="owner-plan-field">
                  <span>Availability</span>
                  <select
                    disabled={isSaving}
                    name="isActive"
                    onChange={handleFormChange}
                    value={String(form.isActive)}
                  >
                    <option value="true">Available</option>
                    <option value="false">Unavailable</option>
                  </select>
                  <small>
                    Availability does not change existing memberships.
                  </small>
                </label>

                <footer className="owner-plan-form__actions">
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
                        className="owner-plan-spinner"
                        size={17}
                        aria-hidden="true"
                      />
                    ) : null}
                    {isSaving
                      ? 'Saving…'
                      : editorMode === 'create'
                        ? 'Create plan'
                        : 'Save changes'}
                  </Button>
                </footer>
              </form>
            )}
          </section>
        </div>
      ) : null}
    </section>
  )
}

export default MembershipPlansManagementPage
