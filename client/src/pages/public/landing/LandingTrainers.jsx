import SafeImage from './SafeImage'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ROUTES } from '../../../routes/routeConfig'

function LandingTrainers({ trainers }) {
  return (
    <section id="trainers" className="landing-section landing-section--container">
      <div className="landing-container">
        <div className="landing-section__heading">
          <div>
            <span className="landing-eyebrow">Coaching staff</span>
            <h2>Led by proven specialists.</h2>
          </div>
          <p>
            Every FITZONE coach holds accredited strength, conditioning, or
            Olympic lifting credentials.
          </p>
          <Link
            to={ROUTES.trainers}
            className="landing-view-plans-link"
          >
            View all trainers
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <div className="landing-trainers">
          {trainers.map((trainer) => (
            <article key={trainer.name} className="landing-trainer">
              <SafeImage
                src={trainer.profileImage || trainer.image}
                alt={trainer.name}
                className="landing-trainer__image"
                fallbackClassName="landing-trainer__fallback"
              />
              <div>
                <h3>{trainer.name}</h3>
                <p>{trainer.specialization || trainer.specialty}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default LandingTrainers
