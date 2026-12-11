import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { generatePath, Link } from 'react-router-dom'
import { Button, Card, StatusBadge } from '../../../components/ui'
import { getPublicMembershipPlans } from '../../../services/publicMembership.service'
import { getPublicMembershipErrorMessage } from '../../../services/publicMembershipApiContract'
import { ROUTES } from '../../../routes/routeConfig'
import './MembershipPlansPage.css'

const formatPrice = (price) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(price)

function MembershipPlansPage() {
  const [plans, setPlans] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    getPublicMembershipPlans()
      .then((loadedPlans) => {
        if (active) {
          setPlans(loadedPlans)
          setLoadError(null)
          setIsLoading(false)
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(error)
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [retryCount])

  return (
    <main className="membership-plans-page">
      <div className="landing-container membership-plans-page__container">
        <div className="membership-plans-page__topbar">
          <Link to={ROUTES.home} className="membership-plans-page__back">
            <ArrowLeft size={18} aria-hidden="true" />
            Back to home
          </Link>
          <Link to={ROUTES.home} className="landing-brand">
            <span className="landing-brand__mark" aria-hidden="true">
              F
            </span>
            <span>FITZONE</span>
          </Link>
        </div>

        <header className="membership-plans-page__header">
          <span className="landing-eyebrow">Membership plans</span>
          <h1>Commit to the work.</h1>
          <p>
            Transparent pricing with full-club access. No hidden initiation
            fees or surprise lock-ins.
          </p>
        </header>

        {isLoading ? (
          <div
            className="membership-plans-page__loading"
            role="status"
            aria-live="polite"
          >
            Loading membership plans...
          </div>
        ) : loadError ? (
          <div
            className="membership-plans-page__loading membership-plans-page__loading--error"
            role="alert"
          >
            <p>{getPublicMembershipErrorMessage(loadError)}</p>
            <Button
              onClick={() => {
                setIsLoading(true)
                setLoadError(null)
                setRetryCount((count) => count + 1)
              }}
              variant="secondary"
            >
              Try again
            </Button>
          </div>
        ) : plans.length === 0 ? (
          <div className="membership-plans-page__loading" role="status">
            No membership plans are currently available.
          </div>
        ) : (
          <div className="membership-plans-page__grid">
            {plans.map((plan) => (
              <MembershipPlanCard key={plan.id} plan={plan} />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

function MembershipPlanCard({ plan }) {
  const isAvailable = plan.isActive

  return (
    <Card
      interactive={isAvailable}
      className={
        plan.popular
          ? 'membership-plan-card membership-plan-card--popular'
          : 'membership-plan-card'
      }
    >
      <div className="membership-plan-card__header">
        <div>
          <h2>{plan.name}</h2>
          <p>{plan.description}</p>
        </div>
        {plan.popular ? (
          <StatusBadge tone="primary">Most popular</StatusBadge>
        ) : null}
      </div>

      <div className="membership-plan-card__price">
        <strong>{formatPrice(plan.price)}</strong>
        <span>/ {plan.durationLabel}</span>
      </div>

      <ul className="membership-plan-card__features">
        {plan.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>

      <div className="membership-plan-card__footer">
        <StatusBadge tone={isAvailable ? 'success' : 'error'}>
          {isAvailable ? 'Available' : 'Unavailable'}
        </StatusBadge>
        <Link
          to={generatePath(ROUTES.checkout, { planId: plan.id })}
          className={
            plan.popular
              ? 'button button--primary button--full'
              : 'button button--secondary button--full'
          }
          aria-disabled={!isAvailable}
          onClick={(event) => {
            if (!isAvailable) {
              event.preventDefault()
            }
          }}
        >
          {isAvailable ? 'Select plan' : 'Unavailable'}
          {isAvailable ? (
            <ArrowRight size={18} aria-hidden="true" />
          ) : null}
        </Link>
      </div>
    </Card>
  )
}

export default MembershipPlansPage
