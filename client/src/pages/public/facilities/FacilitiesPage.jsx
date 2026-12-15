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

function FacilitiesPage() {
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
        <section className="landing-section landing-section--container">
          <div className="landing-container public-cms-content">
            <span className="landing-eyebrow">Facilities & amenities</span>
            <h1>Train your way.</h1>
            {status === 'loading' ? (
              <p role="status">Loading published facilities…</p>
            ) : status === 'error' ? (
              <div role="alert">
                <p>Published facilities could not be loaded.</p>
                <Button onClick={retry} variant="secondary">Try again</Button>
              </div>
            ) : content.facilities.length === 0 ? (
              <p role="status">Published facilities are not available yet.</p>
            ) : (
              <div className="public-cms-content__facilities">
                {content.facilities.map((facility) => (
                  <article className="public-cms-content__facility" key={facility.id}>
                    {facility.imageUrl ? (
                      <SafeImage src={facility.imageUrl} alt={facility.title}
                        className="public-cms-content__image" fallbackClassName="public-cms-content__image-fallback" />
                    ) : null}
                    <h2>{facility.title}</h2>
                    {facility.description ? <p>{facility.description}</p> : null}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <LandingFooter gym={gym} />
    </div>
  )
}

export default FacilitiesPage
