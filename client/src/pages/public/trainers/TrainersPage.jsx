import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, StatusBadge } from '../../../components/ui'
import { getPublishedTrainers } from '../../../services/cms.service'
import { ROUTES } from '../../../routes/routeConfig'
import SafeImage from '../landing/SafeImage'
import './TrainersPage.css'

function TrainersPage() {
  const [trainers, setTrainers] = useState([])
  const [retryCount, setRetryCount] = useState(0)
  const [loadState, setLoadState] = useState({
    key: 0,
    status: 'loading',
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const key = retryCount

    getPublishedTrainers({ signal: controller.signal })
      .then((publishedTrainers) => {
        if (active) {
          setTrainers(publishedTrainers)
          setLoadState({ key, status: 'success', error: null })
        }
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) {
          setLoadState({ key, status: 'error', error })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [retryCount])
  const currentLoadState = loadState.key === retryCount ? loadState : null
  const isLoading = !currentLoadState || currentLoadState.status === 'loading'
  const loadError = currentLoadState?.status === 'error'
    ? currentLoadState.error
    : null

  return (
    <main className="trainers-page">
      <div className="landing-container trainers-page__container">
        <div className="trainers-page__topbar">
          <Link to={ROUTES.home} className="trainers-page__back">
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

        <header className="trainers-page__header">
          <span className="landing-eyebrow">Coaching staff</span>
          <h1>Meet the coaching team.</h1>
          <p>Explore trainer profiles currently published by the gym.</p>
        </header>

        {isLoading ? (
          <div className="trainers-page__loading">
            Loading coaching staff...
          </div>
        ) : loadError ? (
          <div className="trainers-page__loading" role="alert">
            <p>Published trainers could not be loaded.</p>
            <Button onClick={() => setRetryCount((count) => count + 1)} variant="secondary">
              Try again
            </Button>
          </div>
        ) : trainers.length === 0 ? (
          <div className="trainers-page__loading" role="status">
            No trainers are currently published.
          </div>
        ) : (
          <div className="trainers-page__grid">
            {trainers.map((trainer) => (
              <TrainerProfileCard
                key={trainer.id}
                trainer={trainer}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

function TrainerProfileCard({ trainer }) {
  return (
    <Card className="trainer-profile-card">
      <SafeImage
        src={trainer.profileImage}
        alt={trainer.name}
        className="trainer-profile-card__image"
        fallbackClassName="trainer-profile-card__fallback"
      />
      <div className="trainer-profile-card__copy">
        <div className="trainer-profile-card__title">
          <h2>{trainer.name}</h2>
          <StatusBadge tone="primary">Active</StatusBadge>
        </div>
        <p className="trainer-profile-card__specialization">
          {trainer.specialization}
        </p>
        <dl className="trainer-profile-card__details">
          <div>
            <dt>Experience</dt>
            <dd>
              {trainer.experience
                ? `${trainer.experience} years`
                : 'Not provided'}
            </dd>
          </div>
        </dl>
        <p className="trainer-profile-card__bio">
          {trainer.bio || 'Biography unavailable.'}
        </p>
      </div>
    </Card>
  )
}

export default TrainersPage
