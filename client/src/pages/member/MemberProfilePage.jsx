import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, KeyRound, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'
import useAuth from '../../context/useAuth'
import { ROUTES } from '../../routes/routeConfig'
import {
  changeMemberPassword,
  getMemberProfile,
  setMemberPasswordChangeNotice,
  updateMemberProfile,
} from '../../services/memberProfile.service'
import {
  getMemberProfileErrorMessage,
} from '../../services/memberProfileApiContract'
import {
  validateMemberPasswordForm,
  validateMemberProfileForm,
} from './memberProfileForm'
import './MemberDashboardPage.css'
import './MemberProfilePage.css'

const EMPTY_FIELDS = {
  name: '',
  phone: '',
  profileImage: '',
}

const MemberProfilePage = () => {
  const { logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [fields, setFields] = useState(EMPTY_FIELDS)
  const [loadState, setLoadState] = useState({
    status: 'loading',
    error: null,
  })
  const [retryCount, setRetryCount] = useState(0)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [passwordFields, setPasswordFields] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getMemberProfile({ signal: controller.signal })
      .then(({ profile: nextProfile }) => {
        if (!active) {
          return
        }

        setProfile(nextProfile)
        setFields({
          name: nextProfile.name,
          phone: nextProfile.phone || '',
          profileImage: nextProfile.profileImage || '',
        })
        setLoadState({ status: 'success', error: null })
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setLoadState({ status: 'error', error })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [retryCount])

  const retryProfile = useCallback(() => {
    setLoadState({ status: 'loading', error: null })
    setRetryCount((count) => count + 1)
  }, [])

  const handleProfileChange = (event) => {
    const { name, value } = event.target
    setFields((current) => ({ ...current, [name]: value }))
    setProfileError('')
    setProfileSuccess('')
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')

    let changedFields
    try {
      changedFields = validateMemberProfileForm(fields, profile)
    } catch (error) {
      setProfileError(error.message)
      return
    }

    setIsSavingProfile(true)
    try {
      const response = await updateMemberProfile(changedFields)
      setProfile(response.profile)
      setFields({
        name: response.profile.name,
        phone: response.profile.phone || '',
        profileImage: response.profile.profileImage || '',
      })
      setProfileSuccess('Your profile has been updated.')

      try {
        await refreshUser({ silent: true })
      } catch {
        setProfileSuccess('')
        setProfileError(
          'Your profile was saved, but your session could not be refreshed. Reload the page or sign in again.',
        )
      }
    } catch (error) {
      setProfileError(getMemberProfileErrorMessage(error, 'profile'))
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handlePasswordChange = (event) => {
    const { name, value } = event.target
    setPasswordFields((current) => ({ ...current, [name]: value }))
    setPasswordError('')
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    setPasswordError('')

    let payload
    try {
      payload = validateMemberPasswordForm(passwordFields)
    } catch (error) {
      setPasswordError(error.message)
      return
    }

    setIsChangingPassword(true)
    try {
      const response = await changeMemberPassword(payload)
      let loginNotice = response.message

      try {
        await logout()
      } catch {
        loginNotice = `${response.message} Your local session was cleared, but sign-out could not be confirmed with the server.`
      }

      setMemberPasswordChangeNotice(loginNotice)
      navigate(ROUTES.login, {
        replace: true,
        state: { notice: loginNotice },
      })
    } catch (error) {
      setPasswordError(getMemberProfileErrorMessage(error, 'password'))
      setIsChangingPassword(false)
    }
  }

  const profileImage = fields.profileImage.trim()
  const avatarLabel = profile?.name?.trim().charAt(0).toUpperCase() || 'M'

  return (
    <div className="member-dashboard">
      <aside className="member-sidebar member-sidebar--desktop">
        <div>
          <div className="member-brand">
            <span className="member-brand__mark" aria-hidden="true">F</span>
            <span className="member-brand__name">FITZONE</span>
            <span className="member-role">MEMBER</span>
          </div>
          <nav className="member-navigation" aria-label="Member dashboard navigation">
            <Link className="member-nav-link" to={ROUTES.memberDashboard}>
              <span className="member-nav-link__icon" aria-hidden="true">▦</span>
              <span>Dashboard</span>
            </Link>
            <Link
              className="member-nav-link member-nav-link--active"
              to={ROUTES.memberProfile}
              aria-current="page"
            >
              <span className="member-nav-link__icon" aria-hidden="true">○</span>
              <span>My Profile</span>
            </Link>
          </nav>
        </div>
        <div className="member-sidebar__footer">
          <Link className="member-nav-link" to={ROUTES.memberDashboard}>
            <span className="member-nav-link__icon" aria-hidden="true">↪</span>
            <span>Back to dashboard</span>
          </Link>
        </div>
      </aside>

      <div className="member-main">
        <header className="member-topbar">
          <div className="member-topbar__title">
            <Link
              className="member-icon-button member-profile-back"
              to={ROUTES.memberDashboard}
              aria-label="Back to member dashboard"
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </Link>
            <div>
              <h1>Account settings</h1>
              <p>Manage your profile and security</p>
            </div>
          </div>
          <Link className="member-topbar__link" to={ROUTES.memberDashboard}>
            <span className="member-profile-topbar-link-label">Dashboard</span>
          </Link>
        </header>

        <main className="member-content member-profile-content">
          <header className="member-profile-page-heading">
            <span className="member-eyebrow">MEMBER ACCOUNT</span>
            <h2>Profile &amp; security</h2>
            <p>Keep your contact details current and your account secure.</p>
          </header>

          {loadState.status === 'loading' && (
            <div className="member-request-state" role="status">
              <span className="member-loader" aria-hidden="true" />
              <span>Loading your profile…</span>
            </div>
          )}

          {loadState.status === 'error' && (
            <div className="member-request-state member-request-state--error" role="alert">
              <p>{getMemberProfileErrorMessage(loadState.error)}</p>
              <Button size="sm" variant="secondary" onClick={retryProfile}>
                Retry
              </Button>
            </div>
          )}

          {loadState.status === 'success' && profile && (
            <>
              <section className="member-panel member-account-panel">
                <header className="member-section-heading">
                  <div className="member-account-heading">
                    <span className="member-account-avatar">
                      {profile.profileImage ? (
                        <img
                          src={profile.profileImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          loading="lazy"
                        />
                      ) : (
                        <span aria-hidden="true">{avatarLabel}</span>
                      )}
                    </span>
                    <div>
                      <span className="member-eyebrow">MY PROFILE</span>
                      <h2>{profile.name}</h2>
                      <p>{profile.email}</p>
                    </div>
                  </div>
                  <UserRound className="member-account-heading__icon" size={22} aria-hidden="true" />
                </header>

                <form className="member-account-form" onSubmit={handleProfileSubmit}>
                  <div className="member-account-form__grid">
                    <label className="member-account-field" htmlFor="member-profile-name">
                      <span>Full name</span>
                      <input
                        id="member-profile-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        maxLength={100}
                        value={fields.name}
                        onChange={handleProfileChange}
                        required
                      />
                    </label>
                    <label className="member-account-field" htmlFor="member-profile-email">
                      <span>Email address</span>
                      <input
                        id="member-profile-email"
                        type="email"
                        autoComplete="email"
                        value={profile.email}
                        readOnly
                        aria-describedby="member-email-readonly"
                      />
                      <small id="member-email-readonly">Email cannot be changed here.</small>
                    </label>
                    <label className="member-account-field" htmlFor="member-profile-phone">
                      <span>Phone number</span>
                      <input
                        id="member-profile-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={20}
                        value={fields.phone}
                        onChange={handleProfileChange}
                      />
                    </label>
                    <label className="member-account-field" htmlFor="member-profile-image">
                      <span>Profile image URL</span>
                      <input
                        id="member-profile-image"
                        name="profileImage"
                        type="url"
                        inputMode="url"
                        autoComplete="url"
                        maxLength={2048}
                        placeholder="https://…"
                        value={fields.profileImage}
                        onChange={handleProfileChange}
                      />
                      <small>Use an HTTPS image URL. File uploads are not available.</small>
                    </label>
                  </div>

                  {profileError && (
                    <p className="member-inline-error" role="alert">{profileError}</p>
                  )}
                  {profileSuccess && (
                    <p className="member-inline-success" role="status">{profileSuccess}</p>
                  )}

                  <div className="member-account-form__actions">
                    <Button type="submit" disabled={isSavingProfile}>
                      {isSavingProfile ? 'Saving…' : 'Save profile'}
                    </Button>
                  </div>
                </form>

                {profileImage && (
                  <div className="member-account-image-preview">
                    <span className="member-eyebrow">IMAGE PREVIEW</span>
                    <img
                      src={profileImage}
                      alt="Profile image preview"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                    />
                  </div>
                )}
              </section>

              <section className="member-panel member-password-panel">
                <header className="member-section-heading">
                  <div>
                    <span className="member-eyebrow">SECURITY</span>
                    <h2>Change password</h2>
                  </div>
                  <KeyRound className="member-account-heading__icon" size={22} aria-hidden="true" />
                </header>
                <p className="member-password-note">
                  You’ll need to sign in again after your password is changed.
                </p>

                <form className="member-account-form" onSubmit={handlePasswordSubmit}>
                  <div className="member-account-form__grid">
                    <label className="member-account-field" htmlFor="member-current-password">
                      <span>Current password</span>
                      <input
                        id="member-current-password"
                        name="currentPassword"
                        type="password"
                        autoComplete="current-password"
                        value={passwordFields.currentPassword}
                        onChange={handlePasswordChange}
                        required
                      />
                    </label>
                    <label className="member-account-field" htmlFor="member-new-password">
                      <span>New password</span>
                      <input
                        id="member-new-password"
                        name="newPassword"
                        type="password"
                        autoComplete="new-password"
                        value={passwordFields.newPassword}
                        onChange={handlePasswordChange}
                        required
                        aria-describedby="member-password-policy"
                      />
                      <small id="member-password-policy">
                        At least 8 characters with uppercase, lowercase, a number, and a special character.
                      </small>
                    </label>
                    <label className="member-account-field" htmlFor="member-confirm-password">
                      <span>Confirm new password</span>
                      <input
                        id="member-confirm-password"
                        name="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        value={passwordFields.confirmPassword}
                        onChange={handlePasswordChange}
                        required
                      />
                    </label>
                  </div>

                  {passwordError && (
                    <p className="member-inline-error" role="alert">{passwordError}</p>
                  )}

                  <div className="member-account-form__actions">
                    <Button
                      type="submit"
                      variant="secondary"
                      disabled={isChangingPassword}
                    >
                      {isChangingPassword ? 'Updating…' : 'Update password'}
                    </Button>
                  </div>
                </form>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

export default MemberProfilePage
