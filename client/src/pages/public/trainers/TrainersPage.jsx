import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, StatusBadge } from '../../../components/ui'
import { getPublicTrainers } from '../../../services/publicTrainer.service'
import { ROUTES } from '../../../routes/routeConfig'
import SafeImage from '../landing/SafeImage'
import './TrainersPage.css'

function TrainersPage() {
  const [trainers, setTrainers] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    getPublicTrainers().then((fallbackTrainers) => {
      if (active) {
        setTrainers(fallbackTrainers)
        setIsLoading(false)
      }
    })

    return () => {
      active = false
    }
  }, [])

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
          <h1>Led by proven specialists.</h1>
          <p>
            Every FITZONE coach holds accredited strength, conditioning, or
            Olympic lifting credentials.
          </p>
        </header>

        {isLoading ? (
          <div className="trainers-page__loading">
            Loading coaching staff...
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
          {trainer.certifications?.length > 0 ? (
            <div>
              <dt>Certifications</dt>
              <dd>{trainer.certifications.join(', ')}</dd>
            </div>
          ) : null}
        </dl>
        <p className="trainer-profile-card__bio">
          {trainer.bio || 'Biography unavailable.'}
        </p>
      </div>
    </Card>
  )
}

export default TrainersPage
