import { ArrowRight, Clock, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import ContactInquiryForm from './ContactInquiryForm'

function LandingContact({ gym, showPageLink = true }) {
  const Heading = showPageLink ? 'h2' : 'h1'

  return (
    <section id="contact" className="landing-section landing-section--container">
      <div className="landing-container landing-contact">
        <div className="landing-contact__information">
          <div>
            <span className="landing-eyebrow">Get in touch</span>
            <Heading className="landing-contact__title">
              {showPageLink ? 'Visit the club.' : 'Contact FITZONE'}
            </Heading>
            <p>
              Book a private floor tour, ask about corporate memberships, or
              schedule a trial training session with our coaching team.
            </p>
            {showPageLink ? (
              <Link
                to={ROUTES.contact}
                className="landing-view-plans-link"
              >
                Contact page
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          <div className="landing-contact__details">
            <div>
              <MapPin size={20} aria-hidden="true" />
              <span>
                <strong>Club address</strong>
                {gym.address || 'Address not published'}
              </span>
            </div>
            <div>
              <Phone size={20} aria-hidden="true" />
              <span>
                <strong>Phone</strong>
                {gym.phone ? (
                  <a href={`tel:${gym.phone.replace(/[^\d+]/g, '')}`}>
                    {gym.phone}
                  </a>
                ) : 'Phone number not published'}
              </span>
            </div>
            <div>
              <Mail size={20} aria-hidden="true" />
              <span>
                <strong>Email</strong>
                {gym.email ? (
                  <a href={`mailto:${gym.email}`}>{gym.email}</a>
                ) : 'Email address not published'}
              </span>
            </div>
            <div>
              <Clock size={20} aria-hidden="true" />
              <span>
                <strong>Training hours</strong>
                {gym.hours || 'Training hours not published'}
              </span>
            </div>
          </div>
        </div>

        <ContactInquiryForm />
      </div>
    </section>
  )
}

export default LandingContact
