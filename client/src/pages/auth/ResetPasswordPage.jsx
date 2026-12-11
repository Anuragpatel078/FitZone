import { useState } from 'react'
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, Card } from '../../components/ui'
import { resetPassword } from '../../services/auth.service'
import { ROUTES } from '../../routes/routeConfig'
import AuthRecoveryLayout from './AuthRecoveryLayout'

const validatePassword = (password) =>
  password.length >= 8 &&
  new TextEncoder().encode(password).length <= 72 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /\d/.test(password) &&
  /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\;/`~]/.test(password)

function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmVisible, setConfirmVisible] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  const submitReset = async (event) => {
    event.preventDefault()
    const errors = {}

    if (!token) {
      errors.token =
        'A valid reset token is required. Request a new password reset.'
    }

    if (!validatePassword(password)) {
      errors.password =
        'Use 8+ characters with uppercase, lowercase, number and special character (maximum 72 UTF-8 bytes).'
    }

    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      return
    }

    setStatus('loading')
    setMessage('')

    try {
      const response = await resetPassword({
        token,
        password,
      })

      setStatus('success')
      setMessage(response.message)
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <AuthRecoveryLayout
      eyebrow="Set new credentials"
      title="LOCK IN YOUR NEW PASSWORD."
      description="Choose a strong password to protect your FITZONE profile, membership pass, and payment history."
      steps={[
        { number: '01', label: 'Request' },
        { number: '02', label: 'Verify' },
        { number: '03', label: 'Reset' },
      ]}
    >
      <Card className="recovery-card">
        <div className="recovery-card__header">
          <span className="auth-eyebrow">
            Step 3 of 3 · Password update
          </span>
          <h2>Reset password</h2>
          <p>Create a new password for your FITZONE account.</p>
        </div>

        {fieldErrors.token ? (
          <div className="recovery-feedback recovery-feedback--error">
            {fieldErrors.token}
          </div>
        ) : null}

        {status === 'success' || status === 'error' ? (
          <div
            className={
              status === 'success'
                ? 'recovery-feedback recovery-feedback--success'
                : 'recovery-feedback recovery-feedback--error'
            }
            role="status"
          >
            {message}
          </div>
        ) : null}

        {status === 'success' ? (
          <Link
            to={ROUTES.login}
            className="button button--primary button--full"
          >
            Return to login
          </Link>
        ) : (
          <form
            className="auth-form"
            noValidate
            onSubmit={submitReset}
          >
            <PasswordField
              id="reset-password"
              label="New password"
              value={password}
              visible={passwordVisible}
              onToggle={() =>
                setPasswordVisible((current) => !current)
              }
              onChange={(event) => {
                setPassword(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  password: '',
                }))
              }}
              error={fieldErrors.password}
            />

            <PasswordField
              id="reset-confirm-password"
              label="Confirm password"
              value={confirmPassword}
              visible={confirmVisible}
              onToggle={() =>
                setConfirmVisible((current) => !current)
              }
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  confirmPassword: '',
                }))
              }}
              error={fieldErrors.confirmPassword}
            />

            <Button
              type="submit"
              fullWidth
              disabled={status === 'loading'}
              aria-busy={status === 'loading'}
            >
              {status === 'loading'
                ? 'Updating password...'
                : 'Update password'}
              {status !== 'loading' ? (
                <LockKeyhole size={18} aria-hidden="true" />
              ) : null}
            </Button>

            <div className="recovery-card__footer">
              <Link to={ROUTES.login} className="recovery-link">
                <ArrowLeft size={16} aria-hidden="true" />
                Back to login
              </Link>
            </div>
          </form>
        )}
      </Card>
    </AuthRecoveryLayout>
  )
}

function PasswordField({
  id,
  label,
  value,
  visible,
  onToggle,
  onChange,
  error,
}) {
  return (
    <div className="form-field">
      <label className="form-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-password-control">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete="new-password"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="form-field__control"
          required
        />
        <button
          type="button"
          className="auth-password-toggle"
          aria-label={visible ? 'Hide password' : 'Show password'}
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

export default ResetPasswordPage
