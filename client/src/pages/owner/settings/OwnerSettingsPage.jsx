import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CircleHelp,
  Clock3,
  LoaderCircle,
  MapPin,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card } from '../../../components/ui'
import ImageUploadField from '../../../components/ui/ImageUploadField'
import useAuth from '../../../context/useAuth'
import {
  getSettingsErrorMessage,
  getSettingsFieldErrors,
} from '../../../services/settingsApiContract'
import {
  getGymSettings,
  getSettingsOverview,
  updateGymSettings,
  updateOwnerProfile,
} from '../../../services/settings.service'
import { ROUTES } from '../../../routes/routeConfig'
import './OwnerSettingsPage.css'
import { isValidPhoneNumber } from '../../../utils/phone'

const valueOrEmpty = (value) => value ?? ''

function SettingsInput({
  id,
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  readOnly = false,
  maxLength,
  help,
  error,
  placeholder,
}) {
  const errorId = error ? `${id}-error` : undefined

  return (
    <label className="owner-settings-field" htmlFor={id}>
      <span>{label}</span>
      <input
        aria-describedby={errorId}
        aria-invalid={Boolean(error)}
        id={id}
        maxLength={maxLength}
        onChange={onChange}
        placeholder={placeholder}
        readOnly={readOnly}
        required={required}
        type={type}
        value={value}
      />
      {help ? <small>{help}</small> : null}
      {error ? <small className="owner-settings-field__error" id={errorId}>{error}</small> : null}
    </label>
  )
}

function SettingsTextarea({
  id,
  label,
  value,
  onChange,
  rows = 3,
  maxLength,
  help,
  error,
  required = false,
  form,
}) {
  const errorId = error ? `${id}-error` : undefined

  return (
    <label className="owner-settings-field" htmlFor={id}>
      <span>{label}</span>
      <textarea
        aria-describedby={errorId}
        aria-invalid={Boolean(error)}
        form={form}
        id={id}
        maxLength={maxLength}
        onChange={onChange}
        required={required}
        rows={rows}
        value={value}
      />
      {help ? <small>{help}</small> : null}
      {error ? <small className="owner-settings-field__error" id={errorId}>{error}</small> : null}
    </label>
  )
}

function FormNotice({ notice, onDismiss }) {
  if (!notice) {
    return null
  }

  const isError = notice.type === 'error'

  return (
    <div
      className={`owner-settings-notice${isError
        ? ' owner-settings-notice--error'
        : ' owner-settings-notice--success'}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      {isError ? (
        <AlertCircle aria-hidden="true" size={18} />
      ) : (
        <CheckCircle2 aria-hidden="true" size={18} />
      )}
      <span>{notice.message}</span>
      {onDismiss ? (
        <button
          aria-label="Dismiss message"
          className="owner-settings-notice__dismiss"
          onClick={onDismiss}
          type="button"
        >
          ×
        </button>
      ) : null}
    </div>
  )
}

function RequestError({ error, scope, onRetry }) {
  const authorizationError = error?.statusCode === 401
    || error?.statusCode === 403

  return (
    <div className="owner-settings-request-error" role="alert">
      <AlertCircle aria-hidden="true" size={21} />
      <div>
        <strong>Settings could not be loaded</strong>
        <p>{getSettingsErrorMessage(error, scope)}</p>
        {error?.statusCode === 401 ? (
          <Link to={ROUTES.login}>Sign in again</Link>
        ) : null}
        {error?.statusCode === 403 ? (
          <Link to={ROUTES.accessDenied}>View access details</Link>
        ) : null}
      </div>
      {!authorizationError ? (
        <Button onClick={onRetry} size="sm" variant="secondary">
          <RefreshCw aria-hidden="true" size={15} />
          Retry
        </Button>
      ) : null}
    </div>
  )
}

function OwnerSettingsPage() {
  const { refreshUser } = useAuth()
  const [overviewRetry, setOverviewRetry] = useState(0)
  const [overviewState, setOverviewState] = useState(null)
  const [profileDraft, setProfileDraft] = useState(null)
  const [profileErrors, setProfileErrors] = useState({})
  const [profileNotice, setProfileNotice] = useState(null)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [selectedGymId, setSelectedGymId] = useState('')
  const [gymRetry, setGymRetry] = useState(0)
  const [gymState, setGymState] = useState(null)
  const [gymDraft, setGymDraft] = useState(null)
  const [gymErrors, setGymErrors] = useState({})
  const [gymNotice, setGymNotice] = useState(null)
  const [isSavingGym, setIsSavingGym] = useState(false)

  const overviewKey = String(overviewRetry)
  const hasOverview = overviewState?.key === overviewKey
  const isLoadingOverview = !hasOverview || overviewState.status === 'loading'
  const overviewError = hasOverview && overviewState.status === 'error'
    ? overviewState.error
    : null
  const overview = hasOverview && overviewState.status === 'success'
    ? overviewState.overview
    : null
  const gymRequestKey = selectedGymId
    ? `${selectedGymId}:${gymRetry}`
    : ''
  const hasGym = Boolean(
    gymRequestKey && gymState?.key === gymRequestKey,
  )
  const isLoadingGym = Boolean(selectedGymId)
    && (!hasGym || gymState.status === 'loading')
  const gymError = hasGym && gymState.status === 'error'
    ? gymState.error
    : null
  const selectedGym = hasGym && gymState.status === 'success'
    ? gymState.gym
    : null

  useEffect(() => {
    const controller = new AbortController()
    const key = overviewKey

    getSettingsOverview({ signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }

        setOverviewState({ key, status: 'success', overview: result })
        setProfileDraft(result.profile)

        if (result.gyms.length === 1) {
          setSelectedGymId(result.gyms[0].id)
        } else {
          setSelectedGymId((current) => (
            result.gyms.some((gym) => gym.id === current) ? current : ''
          ))
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setOverviewState({ key, status: 'error', error })
        }
      })

    return () => controller.abort()
  }, [overviewKey])

  useEffect(() => {
    if (!selectedGymId) {
      return undefined
    }

    const controller = new AbortController()
    const key = gymRequestKey

    getGymSettings(selectedGymId, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setGymState({ key, status: 'success', gym: result.gym })
          setGymDraft(result.gym)
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setGymState({ key, status: 'error', error })
        }
      })

    return () => controller.abort()
  }, [selectedGymId, gymRequestKey])

  const handleProfileChange = (field, value) => {
    setProfileDraft((current) => ({ ...current, [field]: value }))
    setProfileErrors((current) => ({ ...current, [field]: undefined }))
    setProfileNotice(null)
  }

  const handleGymFieldChange = (field, value) => {
    setGymDraft((current) => ({ ...current, [field]: value }))
    setGymErrors((current) => ({ ...current, [field]: undefined }))
    setGymNotice(null)
  }

  const handleGymGroupChange = (group, field, value) => {
    setGymDraft((current) => ({
      ...current,
      [group]: { ...current[group], [field]: value },
    }))
    setGymErrors((current) => ({
      ...current,
      [`${group}.${field}`]: undefined,
    }))
    setGymNotice(null)
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setProfileErrors({})
    setProfileNotice(null)
    if (profileDraft.phone && !isValidPhoneNumber(profileDraft.phone)) {
      setProfileErrors({ phone: 'Enter a valid phone number with 7 to 15 digits.' })
      setProfileNotice({ type: 'error', message: 'Please correct the highlighted fields.' })
      return
    }
    setIsSavingProfile(true)

    try {
      const result = await updateOwnerProfile(profileDraft)
      setProfileDraft(result.profile)
      setOverviewState((current) => (
        current?.key === overviewKey && current.status === 'success'
          ? {
            ...current,
            overview: { ...current.overview, profile: result.profile },
          }
          : current
      ))

      try {
        await refreshUser({ silent: true })
        setProfileNotice({
          type: 'success',
          message: 'Owner profile saved.',
        })
      } catch {
        setProfileNotice({
          type: 'error',
          message: 'Profile was saved, but the signed-in profile could not refresh. Reload the page to sync it.',
        })
      }
    } catch (error) {
      setProfileErrors(getSettingsFieldErrors(error))
      setProfileNotice({
        type: 'error',
        message: getSettingsErrorMessage(error, 'profile'),
      })
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleGymSubmit = async (event) => {
    event.preventDefault()
    setGymErrors({})
    setGymNotice(null)
    setIsSavingGym(true)

    try {
      const facilitiesOnly = event.nativeEvent.submitter?.value === 'facilities'
      const fields = facilitiesOnly
        ? { facilities: facilitiesText.split('\n').map((item) => item.trim()).filter(Boolean) }
        : { ...gymDraft }
      if (!facilitiesOnly) {
        delete fields.id
        delete fields.facilities
        delete fields.facilitiesText
      }

      const result = await updateGymSettings(selectedGymId, fields)
      setGymState({
        key: gymRequestKey,
        status: 'success',
        gym: result.gym,
      })
      setGymDraft((draft) => facilitiesOnly
        ? { ...draft, facilities: result.gym.facilities, facilitiesText: undefined }
        : { ...result.gym, facilitiesText: draft.facilitiesText })
      setGymNotice({
        type: 'success',
        message: 'Gym settings saved.',
      })
    } catch (error) {
      setGymErrors(getSettingsFieldErrors(error))
      setGymNotice({
        type: 'error',
        message: getSettingsErrorMessage(error, 'gym'),
      })
    } finally {
      setIsSavingGym(false)
    }
  }

  const handleGymSelection = (event) => {
    setSelectedGymId(event.target.value)
    setGymState(null)
    setGymDraft(null)
    setGymErrors({})
    setGymNotice(null)
  }

  const handleRetryOverview = () => {
    setOverviewState(null)
    setOverviewRetry((retry) => retry + 1)
  }

  const handleRetryGym = () => {
    setGymState(null)
    setGymRetry((retry) => retry + 1)
  }

  const profileCanReset = Boolean(overview && profileDraft)
  const facilitiesText = gymDraft
    ? (gymDraft.facilitiesText ?? gymDraft.facilities.join('\n'))
    : ''

  return (
    <main className="owner-settings-page">
      <header className="owner-settings-page__header">
        <div>
          <span className="owner-settings-eyebrow">
            <Settings aria-hidden="true" size={15} />
            SYSTEM CONFIGURATION
          </span>
          <h1>Gym Settings &amp; Configuration</h1>
          <p>
            Manage the gym information and owner profile supported by your
            account.
          </p>
        </div>
      </header>

      <nav className="owner-settings-nav" aria-label="Settings sections">
        <a href="#profile-settings">Gym profile</a>
        <a href="#business-settings">Business information</a>
        <a href="#account-settings">Account profile</a>
      </nav>

      {isLoadingOverview ? (
        <div className="owner-settings-loading" role="status" aria-live="polite">
          <LoaderCircle
            aria-hidden="true"
            className="owner-settings-spinner"
            size={22}
          />
          Loading settings…
        </div>
      ) : null}
      {overviewError ? (
        <RequestError
          error={overviewError}
          onRetry={handleRetryOverview}
          scope="profile"
        />
      ) : null}

      {overview ? (
        <>
          <section className="owner-settings-section" id="profile-settings">
            <header className="owner-settings-section__header">
              <span className="owner-settings-eyebrow">
                <Building2 aria-hidden="true" size={14} />
                01 · CLUB IDENTITY
              </span>
              <h2>Gym Profile Settings</h2>
              <p>
                Update your gym profile, address, contact channels and public
                links.
              </p>
            </header>

            <div className="owner-settings-gym-select">
              <label htmlFor="settings-gym-select">Gym profile</label>
              <select
                id="settings-gym-select"
                onChange={handleGymSelection}
                value={selectedGymId}
              >
                <option value="">
                  {overview.gyms.length > 1
                    ? 'Select a gym to manage'
                    : overview.gyms.length === 0
                      ? 'No gyms available'
                      : 'Select a gym'}
                </option>
                {overview.gyms.map((gym) => (
                  <option key={gym.id} value={gym.id}>{gym.name}</option>
                ))}
              </select>
              {overview.gyms.length > 1 ? (
                <small>
                  Choose the specific owner-owned gym before viewing or saving
                  its settings.
                </small>
              ) : null}
            </div>

            {overview.gyms.length === 0 ? (
              <div className="owner-settings-empty" role="status">
                <CircleHelp aria-hidden="true" size={21} />
                <span>
                  No gym is associated with this owner account. Gym profile
                  settings are unavailable until a gym is created.
                </span>
              </div>
            ) : null}

            {isLoadingGym ? (
              <div className="owner-settings-loading" role="status">
                <LoaderCircle
                  aria-hidden="true"
                  className="owner-settings-spinner"
                  size={20}
                />
                Loading selected gym…
              </div>
            ) : null}
            {gymError ? (
              <RequestError
                error={gymError}
                onRetry={handleRetryGym}
                scope="gym"
              />
            ) : null}

            {selectedGym && gymDraft ? (
              <form
                className="owner-settings-form"
                id="gym-settings-form"
                onSubmit={handleGymSubmit}
              >
                <FormNotice
                  notice={gymNotice}
                  onDismiss={() => setGymNotice(null)}
                />

                <div className="owner-settings-form-grid">
                  <SettingsInput
                    error={gymErrors.name}
                    id="gym-name"
                    label="Gym name"
                    maxLength={150}
                    onChange={(event) => handleGymFieldChange('name', event.target.value)}
                    required
                    value={gymDraft.name}
                  />
                  <SettingsInput
                    error={gymErrors.description}
                    id="gym-description"
                    label="Description / tagline"
                    maxLength={1000}
                    onChange={(event) => handleGymFieldChange('description', event.target.value)}
                    value={valueOrEmpty(gymDraft.description)}
                  />
                  <SettingsInput
                    error={gymErrors['contactInfo.email']}
                    id="gym-email"
                    label="Gym contact email"
                    maxLength={254}
                    onChange={(event) => handleGymGroupChange('contactInfo', 'email', event.target.value)}
                    type="email"
                    value={valueOrEmpty(gymDraft.contactInfo.email)}
                  />
                  <SettingsInput
                    error={gymErrors['contactInfo.phone']}
                    id="gym-phone"
                    label="Gym contact phone"
                    maxLength={20}
                    onChange={(event) => handleGymGroupChange('contactInfo', 'phone', event.target.value)}
                    type="tel"
                    value={valueOrEmpty(gymDraft.contactInfo.phone)}
                  />
                  <ImageUploadField
                    className="owner-settings-field"
                    error={gymErrors.logo}
                    context="gym"
                    help="HTTPS URL or existing /uploads path. Upload a JPEG, PNG, or WebP image and save settings to apply it."
                    id="gym-logo"
                    label="Logo image URL"
                    onChange={(value) => handleGymFieldChange('logo', value)}
                    resourceId={selectedGymId}
                    value={valueOrEmpty(gymDraft.logo)}
                  />
                  <ImageUploadField
                    className="owner-settings-field"
                    error={gymErrors.coverImage}
                    context="gym"
                    help="HTTPS URL or existing /uploads path. Upload a JPEG, PNG, or WebP image and save settings to apply it."
                    id="gym-cover"
                    label="Cover image URL"
                    onChange={(value) => handleGymFieldChange('coverImage', value)}
                    resourceId={selectedGymId}
                    value={valueOrEmpty(gymDraft.coverImage)}
                  />
                  <SettingsInput
                    error={gymErrors['address.line1']}
                    id="gym-address-line1"
                    label="Address line 1"
                    maxLength={200}
                    onChange={(event) => handleGymGroupChange('address', 'line1', event.target.value)}
                    required
                    value={gymDraft.address.line1}
                  />
                  <SettingsInput
                    error={gymErrors['address.line2']}
                    id="gym-address-line2"
                    label="Address line 2"
                    maxLength={200}
                    onChange={(event) => handleGymGroupChange('address', 'line2', event.target.value)}
                    value={valueOrEmpty(gymDraft.address.line2)}
                  />
                  <SettingsInput
                    error={gymErrors['address.city']}
                    id="gym-city"
                    label="City"
                    maxLength={100}
                    onChange={(event) => handleGymGroupChange('address', 'city', event.target.value)}
                    required
                    value={gymDraft.address.city}
                  />
                  <SettingsInput
                    error={gymErrors['address.state']}
                    id="gym-state"
                    label="State / region"
                    maxLength={100}
                    onChange={(event) => handleGymGroupChange('address', 'state', event.target.value)}
                    required
                    value={gymDraft.address.state}
                  />
                  <SettingsInput
                    error={gymErrors['address.postalCode']}
                    id="gym-postal-code"
                    label="Postal code"
                    maxLength={20}
                    onChange={(event) => handleGymGroupChange('address', 'postalCode', event.target.value)}
                    required
                    value={gymDraft.address.postalCode}
                  />
                  <SettingsInput
                    error={gymErrors['address.country']}
                    id="gym-country"
                    label="Country"
                    maxLength={100}
                    onChange={(event) => handleGymGroupChange('address', 'country', event.target.value)}
                    required
                    value={gymDraft.address.country}
                  />
                  <SettingsInput
                    error={gymErrors['socialLinks.website']}
                    id="gym-website"
                    label="Website"
                    maxLength={2048}
                    onChange={(event) => handleGymGroupChange('socialLinks', 'website', event.target.value)}
                    value={valueOrEmpty(gymDraft.socialLinks.website)}
                  />
                  <SettingsInput
                    error={gymErrors['socialLinks.facebook']}
                    id="gym-facebook"
                    label="Facebook URL"
                    maxLength={2048}
                    onChange={(event) => handleGymGroupChange('socialLinks', 'facebook', event.target.value)}
                    value={valueOrEmpty(gymDraft.socialLinks.facebook)}
                  />
                  <SettingsInput
                    error={gymErrors['socialLinks.instagram']}
                    id="gym-instagram"
                    label="Instagram URL"
                    maxLength={2048}
                    onChange={(event) => handleGymGroupChange('socialLinks', 'instagram', event.target.value)}
                    value={valueOrEmpty(gymDraft.socialLinks.instagram)}
                  />
                  <SettingsInput
                    error={gymErrors['socialLinks.youtube']}
                    id="gym-youtube"
                    label="YouTube URL"
                    maxLength={2048}
                    onChange={(event) => handleGymGroupChange('socialLinks', 'youtube', event.target.value)}
                    value={valueOrEmpty(gymDraft.socialLinks.youtube)}
                  />
                </div>

                <SettingsTextarea
                  error={gymErrors.about}
                  id="gym-about"
                  label="About this gym"
                  maxLength={5000}
                  onChange={(event) => handleGymFieldChange('about', event.target.value)}
                  rows={4}
                  value={valueOrEmpty(gymDraft.about)}
                />

                <div className="owner-settings-form__actions">
                  <Button
                    disabled={isSavingGym || isLoadingGym}
                    onClick={() => {
                      setGymDraft(selectedGym)
                      setGymErrors({})
                      setGymNotice(null)
                    }}
                    type="button"
                    variant="secondary"
                  >
                    <RotateCcw aria-hidden="true" size={16} />
                    Reset
                  </Button>
                  <Button disabled={isSavingGym || isLoadingGym} type="submit">
                    {isSavingGym ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="owner-settings-spinner"
                        size={16}
                      />
                    ) : (
                      <Save aria-hidden="true" size={16} />
                    )}
                    Save gym profile
                  </Button>
                </div>
              </form>
            ) : null}
          </section>

          <section className="owner-settings-business-grid" id="business-settings">
            <Card className="owner-settings-section">
              <header className="owner-settings-section__header">
                <span className="owner-settings-eyebrow">
                  <Settings aria-hidden="true" size={14} />
                  02 · BUSINESS INFORMATION
                </span>
                <h2>Facilities &amp; Amenities</h2>
                <p>
                  Facilities are stored on the selected gym profile. Enter one
                  item per line.
                </p>
              </header>
              {selectedGym && gymDraft ? (
                <div className="owner-settings-facilities">
                  <SettingsTextarea
                    error={gymErrors.facilities}
                    form="gym-settings-form"
                    formNoValidate
                    id="gym-facilities"
                    label="Facilities and amenities"
                    onChange={(event) => {
                      setGymDraft((current) => ({
                        ...current,
                        facilitiesText: event.target.value,
                      }))
                      setGymErrors((current) => ({
                        ...current,
                        facilities: undefined,
                      }))
                      setGymNotice(null)
                    }}
                    rows={6}
                    value={facilitiesText}
                  />
                  <Button
                    disabled={isSavingGym || isLoadingGym}
                    form="gym-settings-form"
                    type="submit"
                    value="facilities"
                  >
                    {isSavingGym ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="owner-settings-spinner"
                        size={16}
                      />
                    ) : (
                      <Save aria-hidden="true" size={16} />
                    )}
                    Save facilities
                  </Button>
                </div>
              ) : (
                <p className="owner-settings-muted">
                  Select an owner-owned gym above to view or update its
                  facilities.
                </p>
              )}
            </Card>

            <Card className="owner-settings-section">
              <header className="owner-settings-section__header">
                <span className="owner-settings-eyebrow">
                  <Clock3 aria-hidden="true" size={14} />
                  03 · OPERATIONS
                </span>
                <h2>Operating Days &amp; Hours</h2>
                <p>Unavailable in the current gym data model.</p>
              </header>
              <div className="owner-settings-unavailable">
                <CircleHelp aria-hidden="true" size={21} />
                <p>
                  Operating days, opening and closing times, holidays, and
                  time zone are not stored by the current backend. These
                  settings are intentionally not editable here.
                </p>
              </div>
            </Card>
          </section>

          <section className="owner-settings-section" id="account-settings">
            <header className="owner-settings-section__header">
              <span className="owner-settings-eyebrow">
                <UserRound aria-hidden="true" size={14} />
                04 · OWNER ACCOUNT
              </span>
              <h2>Account Profile</h2>
              <p>
                Update your display name, phone and profile image. Account
                email is shown for reference and cannot be changed here.
              </p>
            </header>
            {profileDraft ? (
              <form
                className="owner-settings-form"
                onSubmit={handleProfileSubmit}
              >
                <FormNotice
                  notice={profileNotice}
                  onDismiss={() => setProfileNotice(null)}
                />
                <div className="owner-settings-form-grid owner-settings-form-grid--profile">
                  <SettingsInput
                    error={profileErrors.name}
                    id="owner-name"
                    label="Display name"
                    maxLength={100}
                    onChange={(event) => handleProfileChange('name', event.target.value)}
                    required
                    value={profileDraft.name}
                  />
                  <SettingsInput
                    help="Account email is read-only in this settings flow."
                    id="owner-email"
                    label="Account email"
                    readOnly
                    type="email"
                    value={profileDraft.email}
                  />
                  <SettingsInput
                    error={profileErrors.phone}
                    id="owner-phone"
                    label="Phone number"
                    maxLength={20}
                    onChange={(event) => handleProfileChange('phone', event.target.value)}
                    type="tel"
                    value={valueOrEmpty(profileDraft.phone)}
                  />
                  <ImageUploadField
                    className="owner-settings-field"
                    error={profileErrors.profileImage}
                    context="profile"
                    help="HTTPS URL or existing /uploads path. Upload a JPEG, PNG, or WebP image and save your profile to apply it."
                    id="owner-profile-image"
                    label="Profile image URL"
                    onChange={(value) => handleProfileChange('profileImage', value)}
                    value={valueOrEmpty(profileDraft.profileImage)}
                  />
                </div>
                <div className="owner-settings-form__actions">
                  <Button
                    disabled={isSavingProfile || isLoadingOverview || !profileCanReset}
                    onClick={() => {
                      setProfileDraft(overview.profile)
                      setProfileErrors({})
                      setProfileNotice(null)
                    }}
                    type="button"
                    variant="secondary"
                  >
                    <RotateCcw aria-hidden="true" size={16} />
                    Reset
                  </Button>
                  <Button disabled={isSavingProfile} type="submit">
                    {isSavingProfile ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="owner-settings-spinner"
                        size={16}
                      />
                    ) : (
                      <Save aria-hidden="true" size={16} />
                    )}
                    Save account profile
                  </Button>
                </div>
              </form>
            ) : null}
          </section>

          <p className="owner-settings-footnote">
            <MapPin aria-hidden="true" size={15} />
            Gym changes are saved only to the explicitly selected gym. No
            operating-hour, holiday, password, payment, membership, or
            authentication settings are changed here.
          </p>
        </>
      ) : null}
    </main>
  )
}

export default OwnerSettingsPage
