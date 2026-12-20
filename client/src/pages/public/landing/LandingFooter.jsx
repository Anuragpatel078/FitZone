import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'

function LandingFooter({ gym }) {
  const contactDetails = [gym.address, gym.phone, gym.email].filter(Boolean)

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
          {contactDetails.length > 0
            ? contactDetails.map((detail) => <p key={detail}>{detail}</p>)
            : <p>Contact details are not currently published.</p>}
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
