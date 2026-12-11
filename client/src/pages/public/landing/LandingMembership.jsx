import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { generatePath, Link } from 'react-router-dom'
import Button from '../../../components/ui/Button'
import { ROUTES } from '../../../routes/routeConfig'
import { getPublicMembershipPlans } from '../../../services/publicMembership.service'

const formatPrice = (price) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(price)

function LandingMembership() {
  const [plans, setPlans] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    getPublicMembershipPlans()
      .then((loadedPlans) => {
        if (active) {
          setPlans(loadedPlans)
          setLoadState('ready')
        }
      })
      .catch(() => {
        if (active) {
          setLoadState('error')
        }
      })

    return () => {
      active = false
    }
  }, [retryCount])

  return (
    <section id="membership" className="landing-section">
      <div className="landing-container">
        <div className="landing-section__heading">
          <div>
            <span className="landing-eyebrow">Membership plans</span>
            <h2>Commit to the work.</h2>
          </div>
          <p>
            Transparent pricing with full-club access. No hidden initiation
            fees or surprise lock-ins.
          </p>
          <Link
            to={ROUTES.membershipPlans}
            className="landing-view-plans-link"
          >
            View all plans
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        {loadState === 'loading' ? (
          <div className="landing-plans-state" role="status" aria-live="polite">
            Loading membership plans…
          </div>
        ) : null}

        {loadState === 'error' ? (
          <div className="landing-plans-state landing-plans-state--error" role="alert">
            <p>Membership plans could not be loaded.</p>
            <Button
              onClick={() => {
                setLoadState('loading')
                setRetryCount((current) => current + 1)
              }}
              variant="secondary"
            >
              Try again
            </Button>
          </div>
        ) : null}

        {loadState === 'ready' && plans.length === 0 ? (
          <div className="landing-plans-state" role="status">
            No membership plans are currently available.
          </div>
        ) : null}

        {loadState === 'ready' && plans.length > 0 ? (
          <div className="landing-plans">
            {plans.map((plan) => (
              <article
                key={plan.id}
                className={
                  plan.popular
                    ? 'landing-plan landing-plan--popular'
                    : 'landing-plan'
                }
              >
                <div>
                  <div className="landing-plan__title-row">
                    <h3>{plan.name}</h3>
                    {plan.popular ? (
                      <span className="landing-plan__badge">
                        Most popular
                      </span>
                    ) : null}
                  </div>
                  <p>{plan.description}</p>
                  <div className="landing-plan__price">
                    <strong>{formatPrice(plan.price)}</strong>
                    <span>/ {plan.durationLabel}</span>
                  </div>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                </div>
                {plan.isActive ? (
                  <Link
                    to={generatePath(ROUTES.checkout, {
                      planId: plan.id,
                    })}
                    className={
                      plan.popular
                        ? 'button button--primary button--full'
                        : 'button button--secondary button--full'
                    }
                  >
                    Select plan
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="button button--secondary button--full"
                    disabled
                  >
                    Unavailable
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export default LandingMembership
