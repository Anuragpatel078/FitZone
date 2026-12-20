import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui'
import usePublicWebsiteContent from '../../../hooks/usePublicWebsiteContent'
import { ROUTES } from '../../../routes/routeConfig'
import LandingFooter from '../landing/LandingFooter'
import LandingHeader from '../landing/LandingHeader'
import { landingData } from '../landing/landingData'
import { resolvePublicGymDetails } from '../landing/contactDetails.js'
import SafeImage from '../landing/SafeImage'
import '../landing/LandingPage.css'
import '../landing/PublicInfoPage.css'

function AboutPage() {
  const { status, content, retry } = usePublicWebsiteContent()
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
        <section className="landing-section">
          <div className="landing-container public-cms-content">
            <span className="landing-eyebrow">About the club</span>
            <h1>{content?.about?.headline || 'About FITZONE'}</h1>
            {status === 'loading' ? (
              <p role="status">Loading published About content…</p>
            ) : status === 'error' ? (
              <div role="alert">
                <p>Published About content could not be loaded.</p>
                <Button onClick={retry} variant="secondary">Try again</Button>
              </div>
            ) : content.about ? (
              <>
                <p className="public-cms-content__lead">{content.about.introduction}</p>
                {content.about.description ? <p>{content.about.description}</p> : null}
                {content.about.mission ? (
                  <div className="public-cms-content__mission">
                    <h2>Our mission</h2>
                    <p>{content.about.mission}</p>
                  </div>
                ) : null}
                {content.about.imageUrl ? (
                  <SafeImage src={content.about.imageUrl} alt={content.about.headline}
                    className="public-cms-content__image" fallbackClassName="public-cms-content__image-fallback" />
                ) : null}
              </>
            ) : (
              <p role="status">Published About content is not available yet.</p>
            )}
          </div>
        </section>
      </main>
      <LandingFooter gym={gym} />
    </div>
  )
}

export default AboutPage
