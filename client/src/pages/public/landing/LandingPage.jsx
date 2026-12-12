import LandingHeader from './LandingHeader'
import LandingHero from './LandingHero'
import LandingMembership from './LandingMembership'
import LandingContact from './LandingContact'
import LandingFooter from './LandingFooter'
import { landingData } from './landingData'
import usePublicWebsiteContent from '../../../hooks/usePublicWebsiteContent'
import usePublishedTrainers from '../../../hooks/usePublishedTrainers'
import {
  PublishedAboutSection,
  PublishedFacilitiesSection,
  PublishedTrainersSection,
} from './LandingCmsSections'
import './LandingPage.css'

function LandingPage() {
  const website = usePublicWebsiteContent()
  const trainerState = usePublishedTrainers()

  return (
    <div className="landing-page">
      <LandingHeader />
      <main>
        <LandingHero data={landingData.hero} />
        <PublishedAboutSection status={website.status} content={website.content} />
        <PublishedFacilitiesSection status={website.status} content={website.content} />
        <LandingMembership />
        <PublishedTrainersSection
          status={trainerState.status}
          trainers={trainerState.trainers}
        />
        <LandingContact gym={landingData.gym} />
      </main>
      <LandingFooter gym={landingData.gym} />
    </div>
  )
}

export default LandingPage
