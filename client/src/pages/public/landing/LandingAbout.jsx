import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import SafeImage from './SafeImage'

function LandingAbout({ data, showPageLink = true }) {
  return (
    <section id="about" className="landing-section">
      <div className="landing-container">
        <div className="landing-about__intro">
          <div>
            <span className="landing-eyebrow">{data.eyebrow}</span>
            <h2>{data.title}</h2>
          </div>
          <div className="landing-about__copy">
            <p>{data.description}</p>
            <p>{data.secondaryDescription}</p>
            {showPageLink ? (
              <Link
                to={ROUTES.about}
                className="landing-view-plans-link"
              >
                About the club
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="landing-about__media">
          <SafeImage
            src={data.image}
            alt="FITZONE training floor"
            className="landing-about__image"
            fallbackClassName="landing-about__fallback"
          />
          <div className="landing-about__media-caption">
            <span>28,000 SQ FT PERFORMANCE CLUB</span>
            <span>OPEN 05:00 – 23:00</span>
          </div>
        </div>

        <div className="landing-stats">
          {data.stats.map((stat) => (
            <article key={stat.label}>
              <strong>{stat.value}</strong>
              <h3>{stat.label}</h3>
              <p>{stat.detail}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default LandingAbout
