import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../routes/routeConfig'
import SafeImage from '../public/landing/SafeImage'
import './AuthenticationPage.css'
import './PasswordRecoveryPage.css'

const AUTH_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCqlEq7yiXuzf1PPtf5LKyKELhxQVIK0f2vR16enMKPjc3xb3Bm5ri8Emov32eKoE4ZqVwIXran3J738n2PLyJ8T-p6Y63KVDlcDCJ9SNlnSzCRQRuwcIjqBwZEZzEaYBXUgoyeN5-kQtJDo5Jxjeo8Iybcjx-v5gFzmawGwoiXkU0eGr7iVLdM_ZK0xPwdb6PFOyKEylfMvdXS2RQfFXUMx44GJb784oqrRRD4YAauhdeR_hyfTmMs'

function AuthRecoveryLayout({
  eyebrow,
  title,
  description,
  steps,
  children,
}) {
  return (
    <main className="recovery-page">
      <aside className="recovery-visual">
        <div className="recovery-visual__image">
          <SafeImage
            src={AUTH_IMAGE_URL}
            alt="FITZONE strength zone with Olympic barbell"
            className="recovery-visual__image-asset"
            fallbackClassName="recovery-visual__image-fallback"
          />
        </div>
        <div className="recovery-visual__overlay" />

        <div className="recovery-visual__top">
          <Link to={ROUTES.home} className="auth-brand">
            <span className="auth-brand__mark" aria-hidden="true">
              F
            </span>
            <span className="auth-brand__name">FITZONE</span>
          </Link>
          <Link to={ROUTES.login} className="auth-back">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Login
          </Link>
        </div>

        <div className="recovery-visual__statement">
          <span className="auth-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="recovery-steps">
            {steps.map((step, index) => (
              <div
                key={step.label}
                className={
                  index === steps.length - 1
                    ? 'recovery-step recovery-step--active'
                    : 'recovery-step'
                }
              >
                <strong>{step.number}</strong>
                <span>{step.label}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <section className="recovery-panel">
        <div className="recovery-panel__inner">{children}</div>
      </section>
    </main>
  )
}

export default AuthRecoveryLayout
