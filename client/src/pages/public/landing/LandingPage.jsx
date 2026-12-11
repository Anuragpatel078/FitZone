import LandingHeader from './LandingHeader'
import LandingHero from './LandingHero'
import LandingAbout from './LandingAbout'
import LandingFacilities from './LandingFacilities'
import LandingMembership from './LandingMembership'
import LandingTrainers from './LandingTrainers'
import LandingContact from './LandingContact'
import LandingFooter from './LandingFooter'
import { landingData } from './landingData'
import './LandingPage.css'

function LandingPage() {
  return (
    <div className="landing-page">
      <LandingHeader />
      <main>
        <LandingHero data={landingData.hero} />
        <LandingAbout data={landingData.about} />
        <LandingFacilities facilities={landingData.facilities} />
        <LandingMembership />
        <LandingTrainers trainers={landingData.trainers} />
        <LandingContact gym={landingData.gym} />
      </main>
      <LandingFooter gym={landingData.gym} />
    </div>
  )
}

export default LandingPage
