import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import useAuth from '../../context/useAuth'
import { Button, Card, FormField } from '../../components/ui'
import { ROUTES } from '../../routes/routeConfig'
import { isValidPhoneNumber } from '../../utils/phone'
import { consumeMemberPasswordChangeNotice } from '../../services/memberProfile.service'
import SafeImage from '../public/landing/SafeImage'
import './AuthenticationPage.css'

const AUTH_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDSi8Q7vW_y2o8C16DXF07m1zEJW2v7GMOJYA5nnwMagxtwxjJmIUhtlx-L1fsruZVj4DsBqH-YdSmtjudHJyq89MpBrLvA4mjzvwawL0MkLdEb0lpNI4ikaJAROu6w8wcqE_mgoHFfHIyxwPBYCspq-0Wa5j6Ljmfc8qfOoNwpv_yF_Zl09H3XcJibetl9BVMuLa7xYWiIiI3Jqm8j0ALvcm24yMstlVWIBZ-J7Cy3K2xxc-l9zvPf'

const initialLoginValues = {
  email: '',
  password: '',
}

const initialRegisterValues = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  termsAccepted: false,
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const validatePassword = (password) =>
  password.length >= 8 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /\d/.test(password) &&
  /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\;/`~]/.test(password)

function AuthenticationPage() {
  const { login, register, error: authError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [memberPasswordNotice] = useState(consumeMemberPasswordChangeNotice)
  const mode =
    location.pathname === ROUTES.register ? 'register' : 'login'
  const [portal, setPortal] = useState('user')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [loginValues, setLoginValues] = useState(initialLoginValues)
  const [registerValues, setRegisterValues] = useState(
    initialRegisterValues,
  )
  const [loginErrors, setLoginErrors] = useState({})
  const [registerErrors, setRegisterErrors] = useState({})
  const [passwordVisible, setPasswordVisible] = useState({
    login: false,
    register: false,
    confirm: false,
    owner: false,
  })

  const switchPortal = (nextPortal) => {
    setPortal(nextPortal)
    setFormError('')
    setLoginErrors({})
    setRegisterErrors({})
  }

  const switchMode = (nextMode) => {
    setFormError('')
    setLoginErrors({})
    setRegisterErrors({})
    navigate(
      nextMode === 'register' ? ROUTES.register : ROUTES.login,
    )
  }

  const togglePassword = (field) => {
    setPasswordVisible((current) => ({
      ...current,
      [field]: !current[field],
    }))
  }

  const handleLoginChange = (event) => {
    const { name, value } = event.target
    setLoginValues((current) => ({ ...current, [name]: value }))
    setLoginErrors((current) => ({ ...current, [name]: '' }))
  }

  const handleRegisterChange = (event) => {
    const { name, value, checked, type } = event.target
    setRegisterValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))
    setRegisterErrors((current) => ({ ...current, [name]: '' }))
  }

  const validateLogin = () => {
    const errors = {}

    if (!emailPattern.test(loginValues.email)) {
      errors.email = 'Enter a valid email address.'
    }

    if (!loginValues.password) {
      errors.password = 'Password is required.'
    }

    setLoginErrors(errors)
    return Object.keys(errors).length === 0
  }

  const validateRegistration = () => {
    const errors = {}

    if (!registerValues.name.trim()) {
      errors.name = 'Please enter your full name.'
    }

    if (!emailPattern.test(registerValues.email)) {
      errors.email = 'Enter a valid email address.'
    }

    if (!isValidPhoneNumber(registerValues.phone)) {
      errors.phone = 'Enter a valid phone number with 7 to 15 digits.'
    }

    if (!validatePassword(registerValues.password)) {
      errors.password =
        'Use 8+ characters with uppercase, lowercase, number and special character.'
    }

    if (
      registerValues.confirmPassword !== registerValues.password
    ) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    if (!registerValues.termsAccepted) {
      errors.termsAccepted =
        'You must accept the terms to register.'
    }

    setRegisterErrors(errors)
    return Object.keys(errors).length === 0
  }

  const submitLogin = async (event) => {
    event.preventDefault()
    setFormError('')

    if (!validateLogin()) {
      return
    }

    setIsSubmitting(true)

    try {
      await login({
        email: loginValues.email.trim().toLowerCase(),
        password: loginValues.password,
      })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const submitRegistration = async (event) => {
    event.preventDefault()
    setFormError('')

    if (!validateRegistration()) {
      return
    }

    setIsSubmitting(true)

    try {
      await register({
        name: registerValues.name.trim(),
        email: registerValues.email.trim().toLowerCase(),
        phone: registerValues.phone.trim(),
        password: registerValues.password,
      })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const activeError = formError || authError?.message

  return (
    <main className="auth-page">
      <aside className="auth-visual">
        <div className="auth-visual__image">
          <SafeImage
            src={AUTH_IMAGE_URL}
            alt="FITZONE strength zone with Olympic barbell"
            className="auth-visual__image-asset"
            fallbackClassName="auth-visual__image-fallback"
          />
        </div>
        <div className="auth-visual__overlay" />

        <div className="auth-visual__top">
          <Link to={ROUTES.home} className="auth-brand">
            <span className="auth-brand__mark" aria-hidden="true">
              F
            </span>
            <span className="auth-brand__name">FITZONE</span>
          </Link>
          <Link to={ROUTES.home} className="auth-back">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Club
          </Link>
        </div>

        <div className="auth-visual__statement">
          <span className="auth-eyebrow">Transform your limits.</span>
          <h1>STEP INTO YOUR STRONGEST CHAPTER.</h1>
          <p>
            Access your training schedule, membership pass, and coaching
            assessments—or sign in to the club operations portal.
          </p>
          <div className="auth-stats">
            <div>
              <strong>2,400+</strong>
              <span>Members</span>
            </div>
            <div>
              <strong>28</strong>
              <span>Trainers</span>
            </div>
            <div>
              <strong>05–23</strong>
              <span>Daily Hours</span>
            </div>
          </div>
        </div>
      </aside>

      <section className="auth-panel">
        <div className="auth-panel__inner">
          <div className="auth-role-switcher">
            <span className="auth-eyebrow auth-eyebrow--muted">
              Select access portal
            </span>
            <div className="auth-role-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={portal === 'user'}
                className={
                  portal === 'user'
                    ? 'auth-role-tab auth-role-tab--active'
                    : 'auth-role-tab'
                }
                onClick={() => switchPortal('user')}
              >
                <UserRound size={18} aria-hidden="true" />
                Member
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={portal === 'owner'}
                className={
                  portal === 'owner'
                    ? 'auth-role-tab auth-role-tab--active'
                    : 'auth-role-tab'
                }
                onClick={() => switchPortal('owner')}
              >
                <ShieldCheck size={18} aria-hidden="true" />
                Owner
              </button>
            </div>
          </div>

          <Card className="auth-card">
            {mode === 'login' && (location.state?.notice || memberPasswordNotice) ? (
              <div className="auth-feedback auth-feedback--success" role="status">
                {location.state?.notice || memberPasswordNotice}
              </div>
            ) : null}
            {portal === 'user' ? (
              <UserAuth
                mode={mode}
                switchMode={switchMode}
                loginValues={loginValues}
                registerValues={registerValues}
                loginErrors={loginErrors}
                registerErrors={registerErrors}
                passwordVisible={passwordVisible}
                togglePassword={togglePassword}
                handleLoginChange={handleLoginChange}
                handleRegisterChange={handleRegisterChange}
                submitLogin={submitLogin}
                submitRegistration={submitRegistration}
                isSubmitting={isSubmitting}
                activeError={activeError}
              />
            ) : (
              <OwnerAuth
                loginValues={loginValues}
                loginErrors={loginErrors}
                passwordVisible={passwordVisible}
                togglePassword={togglePassword}
                handleLoginChange={handleLoginChange}
                submitLogin={submitLogin}
                isSubmitting={isSubmitting}
                activeError={activeError}
              />
            )}
          </Card>
        </div>
      </section>
    </main>
  )
}

function UserAuth({
  mode,
  switchMode,
  loginValues,
  registerValues,
  loginErrors,
  registerErrors,
  passwordVisible,
  togglePassword,
  handleLoginChange,
  handleRegisterChange,
  submitLogin,
  submitRegistration,
  isSubmitting,
  activeError,
}) {
  return (
    <>
      <div className="auth-card__header">
        <div>
          <span className="auth-eyebrow">Member access</span>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
        </div>
        <div className="auth-mode-switch">
          <button
            type="button"
            className={
              mode === 'login'
                ? 'auth-mode-button auth-mode-button--active'
                : 'auth-mode-button'
            }
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            className={
              mode === 'register'
                ? 'auth-mode-button auth-mode-button--active'
                : 'auth-mode-button'
            }
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>
      </div>

      {activeError ? (
        <div className="auth-feedback" role="alert">
          {activeError}
        </div>
      ) : null}

      {mode === 'login' ? (
        <form
          className="auth-form"
          noValidate
          onSubmit={submitLogin}
        >
          <FormField
            id="member-login-email"
            label="Email address"
            type="email"
            name="email"
            value={loginValues.email}
            onChange={handleLoginChange}
            error={loginErrors.email}
            autoComplete="email"
            required
          />

          <PasswordField
            id="member-login-password"
            label="Password"
            name="password"
            value={loginValues.password}
            visible={passwordVisible.login}
            onToggle={() => togglePassword('login')}
            onChange={handleLoginChange}
            error={loginErrors.password}
            autoComplete="current-password"
          />

          <div className="auth-form__options">
            <label className="auth-checkbox">
              <input type="checkbox" />
              <span>Remember me</span>
            </label>
            <Link
              to={ROUTES.forgotPassword}
              className="auth-link-button"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            fullWidth
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Login'}
            {!isSubmitting ? (
              <ArrowRight size={18} aria-hidden="true" />
            ) : null}
          </Button>

          <p className="auth-switch-copy">
            New member?{' '}
            <button
              type="button"
              className="auth-link-button"
              onClick={() => switchMode('register')}
            >
              Create an account
            </button>
          </p>
        </form>
      ) : (
        <form
          className="auth-form"
          noValidate
          onSubmit={submitRegistration}
        >
          <FormField
            id="register-name"
            label="Full name"
            name="name"
            value={registerValues.name}
            onChange={handleRegisterChange}
            error={registerErrors.name}
            autoComplete="name"
            required
          />

          <div className="auth-form__grid">
            <FormField
              id="register-email"
              label="Email address"
              type="email"
              name="email"
              value={registerValues.email}
              onChange={handleRegisterChange}
              error={registerErrors.email}
              autoComplete="email"
              required
            />
            <FormField
              id="register-phone"
              label="Phone number"
              type="tel"
              name="phone"
              value={registerValues.phone}
              onChange={handleRegisterChange}
              error={registerErrors.phone}
              autoComplete="tel"
              required
            />
          </div>

          <PasswordField
            id="register-password"
            label="Password"
            name="password"
            value={registerValues.password}
            visible={passwordVisible.register}
            onToggle={() => togglePassword('register')}
            onChange={handleRegisterChange}
            error={registerErrors.password}
            autoComplete="new-password"
          />

          <PasswordField
            id="register-confirm-password"
            label="Confirm password"
            name="confirmPassword"
            value={registerValues.confirmPassword}
            visible={passwordVisible.confirm}
            onToggle={() => togglePassword('confirm')}
            onChange={handleRegisterChange}
            error={registerErrors.confirmPassword}
            autoComplete="new-password"
          />

          <label className="auth-checkbox auth-checkbox--terms">
            <input
              type="checkbox"
              name="termsAccepted"
              checked={registerValues.termsAccepted}
              onChange={handleRegisterChange}
            />
            <span>
              I accept the Terms and Conditions and Privacy Policy.
            </span>
          </label>
          {registerErrors.termsAccepted ? (
            <span className="auth-field-error">
              {registerErrors.termsAccepted}
            </span>
          ) : null}

          <Button
            type="submit"
            fullWidth
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
            {!isSubmitting ? (
              <ArrowRight size={18} aria-hidden="true" />
            ) : null}
          </Button>

          <p className="auth-switch-copy">
            Already a member?{' '}
            <button
              type="button"
              className="auth-link-button"
              onClick={() => switchMode('login')}
            >
              Login here
            </button>
          </p>
        </form>
      )}
    </>
  )
}

function OwnerAuth({
  loginValues,
  loginErrors,
  passwordVisible,
  togglePassword,
  handleLoginChange,
  submitLogin,
  isSubmitting,
  activeError,
}) {
  return (
    <>
      <div className="auth-card__header">
        <div>
          <span className="auth-eyebrow">Owner access</span>
          <h2>Secure owner login</h2>
        </div>
        <span className="auth-restricted">
          <ShieldCheck size={16} aria-hidden="true" />
          Restricted
        </span>
      </div>

      <div className="auth-security-note">
        <LockKeyhole size={20} aria-hidden="true" />
        <p>
          Owner accounts are created exclusively through secure administrative
          provisioning. Public registration is disabled for this portal.
        </p>
      </div>

      {activeError ? (
        <div className="auth-feedback" role="alert">
          {activeError}
        </div>
      ) : null}

      <form
        className="auth-form"
        noValidate
        onSubmit={submitLogin}
      >
        <FormField
          id="owner-email"
          label="Email"
          type="email"
          name="email"
          value={loginValues.email}
          onChange={handleLoginChange}
          error={loginErrors.email}
          autoComplete="email"
          required
        />

        <PasswordField
          id="owner-password"
          label="Password"
          name="password"
          value={loginValues.password}
          visible={passwordVisible.owner}
          onToggle={() => togglePassword('owner')}
          onChange={handleLoginChange}
          error={loginErrors.password}
          autoComplete="current-password"
        />

        <div className="auth-form__options">
          <label className="auth-checkbox">
            <input type="checkbox" />
            <span>Remember me</span>
          </label>
          <Link
            to={ROUTES.forgotPassword}
            className="auth-link-button"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          fullWidth
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'Signing in...' : 'Secure login'}
          {!isSubmitting ? (
            <LockKeyhole size={18} aria-hidden="true" />
          ) : null}
        </Button>
      </form>
    </>
  )
}

function PasswordField({
  id,
  label,
  name,
  value,
  visible,
  onToggle,
  onChange,
  error,
  autoComplete,
}) {
  return (
    <div className="form-field">
      <label className="form-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-password-control">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="form-field__control"
          required
        />
        <button
          type="button"
          className="auth-password-toggle"
          aria-label={
            visible ? 'Hide password' : 'Show password'
          }
          onClick={onToggle}
        >
          {visible ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <span id={`${id}-error`} className="form-field__error">
          {error}
        </span>
      ) : null}
    </div>
  )
}

export default AuthenticationPage
