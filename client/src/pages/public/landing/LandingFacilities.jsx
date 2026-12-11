import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import SafeImage from './SafeImage'

function LandingFacilities({ facilities, showPageLink = true }) {
  return (
    <section id="facilities" className="landing-section landing-section--container">
      <div className="landing-container">
        <div className="landing-section__heading">
          <div>
            <span className="landing-eyebrow">Training zones</span>
            <h2>Four dedicated facilities.</h2>
          </div>
          <div>
            <p>
              Purpose-built environments separated by discipline so every
              session runs at full intensity.
            </p>
            {showPageLink ? (
              <Link
                to={ROUTES.facilities}
                className="landing-view-plans-link"
              >
                Explore facilities
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="landing-facilities">
          {facilities.map((facility) => (
            <article key={facility.name} className="landing-facility">
              <SafeImage
                src={facility.image}
                alt={facility.name}
                className="landing-facility__image"
                fallbackClassName="landing-facility__fallback"
              />
              <div className="landing-facility__copy">
                <h3>{facility.name}</h3>
                <p>{facility.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default LandingFacilities
