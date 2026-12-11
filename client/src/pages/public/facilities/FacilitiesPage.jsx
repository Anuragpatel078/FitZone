import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import LandingFacilities from '../landing/LandingFacilities'
import LandingFooter from '../landing/LandingFooter'
import LandingHeader from '../landing/LandingHeader'
import { landingData } from '../landing/landingData'
import '../landing/LandingPage.css'
import '../landing/PublicInfoPage.css'

function FacilitiesPage() {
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
        <LandingFacilities
          facilities={landingData.facilities}
          showPageLink={false}
        />
      </main>
      <LandingFooter gym={landingData.gym} />
    </div>
  )
}

export default FacilitiesPage
