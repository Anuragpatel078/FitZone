import { useState } from 'react'
import {
  MapPin,
  Server,
  ShieldAlert,
  WifiOff,
  Wrench,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui'
import useAuth from '../../context/useAuth'
import apiClient from '../../services/apiClient'
import { ROUTES } from '../../routes/routeConfig'
import { getPostLoginRedirect } from '../../routes/routeAccess'
import ErrorPageLayout from './ErrorPageLayout'

function HealthStatusAction({
  label,
  checkingLabel,
  onlineMessage,
  offlineMessage,
}) {
  const [status, setStatus] = useState('idle')

  async function checkHealth() {
    setStatus('checking')

    try {
      await apiClient.get('/health', { timeout: 8000 })
      setStatus('online')
    } catch {
      setStatus('offline')
    }
  }

  return (
    <>
      <Button
        type="button"
        onClick={checkHealth}
        disabled={status === 'checking'}
      >
        {status === 'checking' ? checkingLabel : label}
      </Button>
      {status === 'online' ? (
        <p className="error-page__status error-page__status--online" role="status">
          {onlineMessage}
        </p>
      ) : null}
      {status === 'offline' ? (
        <p className="error-page__status error-page__status--offline" role="alert">
          {offlineMessage}
        </p>
      ) : null}
    </>
  )
}

function AccessDeniedPage() {
  const { user, isAuthenticated } = useAuth()
  const dashboardPath = isAuthenticated
    ? getPostLoginRedirect(user?.role)
    : ROUTES.login

  return (
    <ErrorPageLayout
      code="ERROR 403"
      codeTone="error"
      codeBadge="403"
      icon={ShieldAlert}
      iconTone="error"
      eyebrow="Restricted zone"
      title="Access denied"
      description="Your current role does not have permission to view this resource. Contact the FITZONE Club Owner if you need elevated access."
      actions={
        <>
          <Link to={dashboardPath} className="button button--primary">
            Return to Dashboard
          </Link>
          <Link to={ROUTES.contact} className="button button--secondary">
            Contact FITZONE
          </Link>
        </>
      }
      footer="FITZONE ROLE-BASED ACCESS CONTROL"
    />
  )
}

function NotFoundPage() {
  return (
    <ErrorPageLayout
      code="ERROR 404"
      icon={MapPin}
      largeCode="404"
      eyebrow="Route not found"
      title="Page not found"
      description="The training zone, member route, or page you requested does not exist or has been moved."
      actions={
        <Link to={ROUTES.home} className="button button--primary">
          Back to Home
        </Link>
      }
      footer="FITZONE ATHLETIC CLUB • SYSTEM ROUTE CHECK"
    />
  )
}

function InternalServerErrorPage() {
  return (
    <ErrorPageLayout
      code="ERROR 500"
      codeTone="error"
      icon={Server}
      iconTone="error"
      eyebrow="500 · Server fault"
      title="Internal server error"
      description="Something went wrong while processing your request. Please try again later or contact FITZONE support."
      actions={
        <>
          <HealthStatusAction
            label="Check server status"
            checkingLabel="Checking server..."
            onlineMessage="The FITZONE health endpoint responded. The original request may still need attention."
            offlineMessage="The FITZONE health endpoint could not be reached. Please try again later."
          />
          <Link to={ROUTES.contact} className="button button--secondary">
            Contact Support
          </Link>
        </>
      }
      footer="INCIDENT REF: FZ-SRV-500"
    />
  )
}

function MaintenancePage() {
  return (
    <ErrorPageLayout
      code="SYSTEM UPGRADE"
      icon={Wrench}
      eyebrow="Scheduled maintenance"
      title="We'll be back stronger"
      description="FITZONE is undergoing scheduled platform maintenance. No live maintenance schedule or return estimate is connected to this page."
      footer="FITZONE ATHLETIC CLUB • STATUS PORTAL"
    >
      <div className="error-page__maintenance-note">
        <span className="error-page__maintenance-label">Estimated return</span>
        <strong>No live return estimate available</strong>
      </div>
    </ErrorPageLayout>
  )
}

function NetworkErrorPage() {
  return (
    <ErrorPageLayout
      code="OFFLINE"
      icon={WifiOff}
      eyebrow="Connection error"
      title="No internet connection"
      description="Unable to reach FITZONE servers. Check your Wi-Fi or mobile data connection, then run a connection check."
      actions={
        <>
          <HealthStatusAction
            label="Retry connection"
            checkingLabel="Checking connection..."
            onlineMessage="FITZONE is reachable. Return home and try your previous action again."
            offlineMessage="FITZONE is still unreachable. Check your connection and try again."
          />
          <Link to={ROUTES.home} className="button button--secondary">
            Back to Home
          </Link>
        </>
      }
      footer="FITZONE OFFLINE FALLBACK"
    />
  )
}

export {
  AccessDeniedPage,
  InternalServerErrorPage,
  MaintenancePage,
  NetworkErrorPage,
  NotFoundPage,
}
