import { useState } from 'react'
import { ArrowLeft, ArrowRight, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, FormField } from '../../components/ui'
import { forgotPassword } from '../../services/auth.service'
import { ROUTES } from '../../routes/routeConfig'
import AuthRecoveryLayout from './AuthRecoveryLayout'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  const submitForgotPassword = async (event) => {
    event.preventDefault()
    setFieldError('')
    setMessage('')

    if (!emailPattern.test(email)) {
      setFieldError('Enter a valid email address.')
      return
    }

    setStatus('loading')

    try {
      const response = await forgotPassword({
        email: email.trim().toLowerCase(),
      })

      setStatus('success')
      setMessage(
        response.message ||
          'If an account exists for this email, password reset instructions may be available.',
      )
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <AuthRecoveryLayout
      eyebrow="Account recovery"
      title="GET BACK ON THE FLOOR FAST."
      description="Recover access to your FITZONE membership pass, training schedule, and club portal."
      steps={[
        { number: '01', label: 'Request' },
        { number: '02', label: 'Verify' },
        { number: '03', label: 'Reset' },
      ]}
    >
      <Card className="recovery-card">
        <div className="recovery-card__header">
          <span className="auth-eyebrow">
            Step 1 of 3 · Password recovery
          </span>
          <h2>Forgot password</h2>
          <p>
            Enter your registered email address. The response is generic
            to protect account privacy.
          </p>
        </div>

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

        <form
          className="auth-form"
          noValidate
          onSubmit={submitForgotPassword}
        >
          <div className="recovery-email-field">
            <Mail size={18} aria-hidden="true" />
            <FormField
              id="recovery-email"
              label="Email address"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setFieldError('')
              }}
              error={fieldError}
              autoComplete="email"
              required
            />
          </div>

          <Button
            type="submit"
            fullWidth
            disabled={status === 'loading'}
            aria-busy={status === 'loading'}
          >
            {status === 'loading'
              ? 'Submitting...'
              : 'Send reset request'}
            {status !== 'loading' ? (
              <ArrowRight size={18} aria-hidden="true" />
            ) : null}
          </Button>

          <div className="recovery-card__footer">
            <Link to={ROUTES.login} className="recovery-link">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to login
            </Link>
          </div>
        </form>
      </Card>
    </AuthRecoveryLayout>
  )
}

export default ForgotPasswordPage
