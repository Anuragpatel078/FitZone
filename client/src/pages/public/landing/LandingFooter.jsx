import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'

function LandingFooter({ gym }) {
  return (
    <footer className="landing-footer">
      <div className="landing-container landing-footer__grid">
        <div>
          <Link to={ROUTES.home} className="landing-brand">
            <span className="landing-brand__mark" aria-hidden="true">
              F
            </span>
            <span>FITZONE</span>
          </Link>
          <p>
            Transform your limits. Premium strength, conditioning, and
            recovery club.
          </p>
        </div>
        <div>
          <h3>Navigation</h3>
          <Link to={ROUTES.home}>Home</Link>
          <Link to={ROUTES.about}>About</Link>
          <Link to={ROUTES.facilities}>Facilities</Link>
          <Link to={ROUTES.membershipPlans}>Membership</Link>
          <Link to={ROUTES.trainers}>Trainers</Link>
          <Link to={ROUTES.contact}>Contact</Link>
        </div>
        <div>
          <h3>Club info</h3>
          <p>{gym.address}</p>
          <p>{gym.phone}</p>
          <p>{gym.email}</p>
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
