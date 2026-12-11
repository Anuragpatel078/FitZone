import { Link } from 'react-router-dom'
import { ROUTES } from '../../routes/routeConfig'
import './ErrorPages.css'

function ErrorPageLayout({
  code,
  codeBadge,
  codeTone = 'neutral',
  icon: Icon,
  iconTone = 'primary',
  eyebrow,
  title,
  description,
  largeCode,
  actions,
  footer,
  children,
}) {
  return (
    <div className={`error-page error-page--${iconTone}`}>
      <header className="error-page__header">
        <div className="error-page__header-inner">
          <Link to={ROUTES.home} className="landing-brand">
            <span className="landing-brand__mark" aria-hidden="true">
              F
            </span>
            <span>FITZONE</span>
          </Link>
          <span
            className={`error-page__header-code error-page__header-code--${codeTone}`}
          >
            {code}
          </span>
        </div>
      </header>

      <main className="error-page__main">
        <section className="error-page__card">
          <div className="error-page__icon">
            <Icon size={42} strokeWidth={1.7} aria-hidden="true" />
            {codeBadge ? (
              <span className="error-page__icon-badge">{codeBadge}</span>
            ) : null}
          </div>

          <div className="error-page__copy">
            {largeCode ? (
              <span className="error-page__large-code">{largeCode}</span>
            ) : null}
            <span className={`landing-eyebrow error-page__eyebrow--${iconTone}`}>
              {eyebrow}
            </span>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

          {children}

          {actions ? (
            <div className="error-page__actions">{actions}</div>
          ) : null}
        </section>
      </main>

      <footer className="error-page__footer">{footer}</footer>
    </div>
  )
}

export default ErrorPageLayout
