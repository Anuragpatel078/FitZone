import { useState } from 'react'
import { ArrowLeft, MailCheck } from 'lucide-react'
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { Button, Card, FormField } from '../../components/ui'
import useAuth from '../../context/useAuth'
import {
  resendVerification,
  verifyEmail,
} from '../../services/auth.service'
import { getPostLoginRedirect } from '../../routes/routeAccess'
import { ROUTES } from '../../routes/routeConfig'
import AuthRecoveryLayout from './AuthRecoveryLayout'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout, refreshUser, verificationDelivery } = useAuth()
  const token = searchParams.get('token')
  const verificationRequired =
    location.state?.verificationRequired === true
  const returnLocation = location.state?.from
  const [logoutMessage, setLogoutMessage] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [verificationStatus, setVerificationStatus] = useState('idle')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [email, setEmail] = useState(
    location.state?.email ?? user?.email ?? '',
  )
  const [resendStatus, setResendStatus] = useState('idle')
  const [resendMessage, setResendMessage] = useState('')

  const submitVerification = async (event) => {
    event.preventDefault()
    if (!token || verificationStatus === 'loading') {
      return
    }

    setVerificationStatus('loading')
    setVerificationMessage('')

    try {
      const response = await verifyEmail(token)
      if (user) {
        await refreshUser({ silent: true })
      }
      setVerificationStatus('success')
      setVerificationMessage(response.message)
    } catch (error) {
      setVerificationStatus('error')
      setVerificationMessage(error.message)
    }
  }

  const submitResend = async (event) => {
    event.preventDefault()
    setResendMessage('')

    const normalizedEmail = (email || user?.email || '').trim().toLowerCase()
    if (!emailPattern.test(normalizedEmail)) {
      setResendStatus('error')
      setResendMessage('Enter a valid email address.')
      return
    }

    setResendStatus('loading')
    try {
      const response = await resendVerification({
        email: normalizedEmail,
      })
      setResendStatus('success')
      setResendMessage(response.message)
    } catch (error) {
      setResendStatus('error')
      setResendMessage(
        error.statusCode === 429
          ? 'Too many requests. Please wait before requesting another verification email.'
          : error.message,
      )
    }
  }

  const signOut = async () => {
    setIsLoggingOut(true)
    setLogoutMessage('')
    try {
      await logout()
      navigate(ROUTES.login, { replace: true })
    } catch (error) {
      setLogoutMessage(error.message)
    } finally {
      setIsLoggingOut(false)
    }
  }

  const continueTo = user
    ? getPostLoginRedirect(user.role, returnLocation)
    : ROUTES.login

  return (
    <AuthRecoveryLayout
      eyebrow="Account verification"
      title={verificationRequired ? 'VERIFY TO CONTINUE.' : 'ONE LAST STEP.'}
      description={
        verificationRequired
          ? 'Verify your email address before accessing member features.'
          : 'Verify your email address to complete your FITZONE account setup.'
      }
      steps={[
        { number: '01', label: 'Register' },
        { number: '02', label: 'Verify' },
        { number: '03', label: 'Get started' },
      ]}
    >
      <Card className="recovery-card">
        <div className="recovery-card__header">
          <span className="auth-eyebrow">
            Account security · Email verification
          </span>
          <h2>Verify your email</h2>
          <p>
            Confirm the address linked to your FITZONE account.
            Verification links expire after 24 hours.
          </p>
        </div>

        {!token && verificationDelivery && verificationDelivery !== 'sent' && resendStatus === 'idle' ? (
          <p className="recovery-feedback recovery-feedback--error" role="alert">
            Your account was created, but we could not send the verification email.
            Try resending it later or contact the gym.
          </p>
        ) : null}

        {verificationRequired ? (
          <div className="recovery-feedback" role="status">
            Member features are restricted until your email is verified.
          </div>
        ) : null}

        {verificationMessage ? (
          <div
            className={
              verificationStatus === 'success'
                ? 'recovery-feedback recovery-feedback--success'
                : 'recovery-feedback recovery-feedback--error'
            }
            role="status"
          >
            {verificationMessage}
          </div>
        ) : null}

        {verificationStatus === 'success' ? (
          <Link
            to={continueTo}
            state={user ? undefined : { from: returnLocation }}
            className="button button--primary button--full"
          >
            {user ? 'Continue to your account' : 'Continue to login'}
          </Link>
        ) : (
          <form
            className="auth-form"
            noValidate
            onSubmit={submitVerification}
          >
            <Button
              type="submit"
              fullWidth
              disabled={!token || verificationStatus === 'loading'}
              aria-busy={verificationStatus === 'loading'}
            >
              {verificationStatus === 'loading'
                ? 'Verifying email...'
                : 'Verify email address'}
              {verificationStatus !== 'loading' ? (
                <MailCheck size={18} aria-hidden="true" />
              ) : null}
            </Button>
          </form>
        )}

        <div className="recovery-card__header">
          <h2>Need a new link?</h2>
          <p>
            Enter your account email. We will only send instructions
            when an unverified account matches.
          </p>
        </div>

        {resendMessage ? (
          <div
            className={
              resendStatus === 'success'
                ? 'recovery-feedback recovery-feedback--success'
                : 'recovery-feedback recovery-feedback--error'
            }
            role="status"
          >
            {resendMessage}
          </div>
        ) : null}

        <form className="auth-form" noValidate onSubmit={submitResend}>
          <FormField
            id="verification-email"
            label="Email address"
            type="email"
            value={email || user?.email || ''}
            onChange={(event) => {
              setEmail(event.target.value)
              setResendMessage('')
              setResendStatus('idle')
            }}
            autoComplete="email"
            required
          />
          <Button
            type="submit"
            fullWidth
            disabled={resendStatus === 'loading'}
            aria-busy={resendStatus === 'loading'}
          >
            {resendStatus === 'loading'
              ? 'Sending...'
              : 'Resend verification email'}
          </Button>
        </form>

        <div className="recovery-card__footer">
          {!user ? (
            <Link to={ROUTES.login} className="recovery-link">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to login
            </Link>
          ) : null}
          {user ? (
            <Button
              type="button"
              variant="secondary"
              onClick={signOut}
              disabled={isLoggingOut}
              aria-busy={isLoggingOut}
            >
              {isLoggingOut ? 'Signing out...' : 'Sign out'}
            </Button>
          ) : null}
        </div>
        {logoutMessage ? (
          <div
            className="recovery-feedback recovery-feedback--error"
            role="alert"
          >
            {logoutMessage}
          </div>
        ) : null}
      </Card>
    </AuthRecoveryLayout>
  )
}

export default VerifyEmailPage
