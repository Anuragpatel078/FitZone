import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'
import SafeImage from './SafeImage'

function PublishedAboutSection({ status, content }) {
  return (
    <section className="landing-section">
      <div className="landing-container landing-cms-section">
        <div>
          <span className="landing-eyebrow">About the club</span>
          {status === 'loading' ? <p role="status">Loading published content…</p> : null}
          {status === 'error' ? <p role="alert">Published About content is unavailable.</p> : null}
          {status === 'success' && !content?.about ? (
            <p role="status">About content has not been published yet.</p>
          ) : null}
          {status === 'success' && content?.about ? (
            <>
              <h2>{content.about.headline}</h2>
              <p>{content.about.introduction}</p>
              {content.about.description ? <p>{content.about.description}</p> : null}
              {content.about.mission ? <p>{content.about.mission}</p> : null}
            </>
          ) : null}
          <Link className="landing-view-plans-link" to={ROUTES.about}>
            About the club <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        {content?.about?.imageUrl ? (
          <SafeImage src={content.about.imageUrl} alt={content.about.headline}
            className="landing-cms-section__image" fallbackClassName="landing-cms-section__image-fallback" />
        ) : null}
      </div>
    </section>
  )
}

function PublishedFacilitiesSection({ status, content }) {
  const facilities = content?.facilities ?? []

  return (
    <section className="landing-section landing-section--container">
      <div className="landing-container">
        <div className="landing-section__heading">
          <div>
            <span className="landing-eyebrow">Facilities & amenities</span>
            <h2>Explore the gym.</h2>
          </div>
          <Link className="landing-view-plans-link" to={ROUTES.facilities}>
            View facilities <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        {status === 'loading' ? <p role="status">Loading published facilities…</p> : null}
        {status === 'error' ? <p role="alert">Published facilities are unavailable.</p> : null}
        {status === 'success' && facilities.length === 0 ? (
          <p role="status">Facilities have not been published yet.</p>
        ) : null}
        {status === 'success' && facilities.length > 0 ? (
          <div className="landing-cms-facilities">
            {facilities.map((facility) => (
              <article className="landing-cms-facility" key={facility.id}>
                {facility.imageUrl ? (
                  <SafeImage src={facility.imageUrl} alt={facility.title}
                    className="landing-cms-section__image" fallbackClassName="landing-cms-section__image-fallback" />
                ) : null}
                <h3>{facility.title}</h3>
                {facility.description ? <p>{facility.description}</p> : null}
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

function PublishedTrainersSection({ status, trainers }) {
  return (
    <section id="trainers" className="landing-section landing-section--container">
      <div className="landing-container">
        <div className="landing-section__heading">
          <div>
            <span className="landing-eyebrow">Coaching staff</span>
            <h2>Meet our trainers.</h2>
          </div>
          <Link className="landing-view-plans-link" to={ROUTES.trainers}>
            View all trainers <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        {status === 'loading' ? <p role="status">Loading published trainers…</p> : null}
        {status === 'error' ? <p role="alert">Published trainers are unavailable.</p> : null}
        {status === 'success' && trainers.length === 0 ? (
          <p role="status">No trainers have been published yet.</p>
        ) : null}
        {status === 'success' && trainers.length > 0 ? (
          <div className="landing-trainers">
            {trainers.slice(0, 4).map((trainer) => (
              <article className="landing-trainer" key={trainer.id}>
                <SafeImage src={trainer.profileImage} alt={trainer.name}
                  className="landing-trainer__image" fallbackClassName="landing-trainer__fallback" />
                <div>
                  <h3>{trainer.name}</h3>
                  <p>{trainer.specialization}</p>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export {
  PublishedAboutSection,
  PublishedFacilitiesSection,
  PublishedTrainersSection,
}
