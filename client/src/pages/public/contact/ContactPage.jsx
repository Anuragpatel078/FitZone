import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import LandingContact from '../landing/LandingContact'
import LandingFooter from '../landing/LandingFooter'
import LandingHeader from '../landing/LandingHeader'
import usePublicWebsiteContent from '../../../hooks/usePublicWebsiteContent'
import { landingData } from '../landing/landingData'
import { resolvePublicGymDetails } from '../landing/contactDetails.js'
import '../landing/LandingPage.css'
import '../landing/PublicInfoPage.css'

function ContactPage() {
  const { content } = usePublicWebsiteContent()
  const gym = resolvePublicGymDetails(content?.contact, landingData.gym)

  return (
    <div className="landing-page">
      <LandingHeader />
      <main>
        <div className="landing-container public-info-page__back">
          <Link to={ROUTES.home} className="landing-view-plans-link">
            <ArrowLeft size={18} aria-hidden="true" />
            Back to home
          </Link>
        </div>
        <LandingContact
          gym={gym}
          showPageLink={false}
        />
      </main>
      <LandingFooter gym={gym} />
    </div>
  )
}

export default ContactPage
