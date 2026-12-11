import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import SafeImage from './SafeImage'

function LandingHero({ data }) {
  return (
    <section id="home" className="landing-hero">
      <SafeImage
        src={data.image}
        alt="FITZONE performance training floor"
        className="landing-hero__image"
        fallbackClassName="landing-hero__fallback"
      />
      <div className="landing-hero__overlay" />
      <div className="landing-container landing-hero__content">
        <span className="landing-eyebrow">{data.eyebrow}</span>
        <h1>{data.title}</h1>
        <p>{data.description}</p>
        <div className="landing-hero__actions">
          <Link
            to={ROUTES.register}
            className="button button--primary button--lg"
          >
            Join now
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <a
            href="#membership"
            className="button button--secondary button--lg"
          >
            Explore memberships
          </a>
        </div>
      </div>
    </section>
  )
}

export default LandingHero
