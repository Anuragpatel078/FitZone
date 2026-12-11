import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../routes/routeConfig'

const navigation = [
  ['Home', ROUTES.home],
  ['About', ROUTES.about],
  ['Facilities', ROUTES.facilities],
  ['Membership', ROUTES.membershipPlans],
  ['Trainers', ROUTES.trainers],
  ['Contact', ROUTES.contact],
]

function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="landing-header">
      <div className="landing-header__inner">
        <Link to={ROUTES.home} className="landing-brand">
          <span className="landing-brand__mark" aria-hidden="true">
            F
          </span>
          <span>FITZONE</span>
        </Link>

        <nav className="landing-nav" aria-label="Primary navigation">
          {navigation.map(([label, path]) => (
            <Link key={path} to={path}>
              {label}
            </Link>
          ))}
        </nav>

        <div className="landing-header__actions">
          <Link to={ROUTES.login} className="landing-login-link">
            Login
          </Link>
          <Link
            to={ROUTES.register}
            className="button button--primary"
          >
            Join now
          </Link>
        </div>

        <button
          type="button"
          className="landing-menu-button"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
        >
          {menuOpen ? (
            <X size={22} aria-hidden="true" />
          ) : (
            <Menu size={22} aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen ? (
        <nav className="landing-mobile-nav" aria-label="Mobile navigation">
          {navigation.map(([label, path]) => (
            <Link
              key={path}
              to={path}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </Link>
          ))}
          <Link to={ROUTES.login}>Login</Link>
          <Link to={ROUTES.register} className="button button--primary">
            Join now
          </Link>
        </nav>
      ) : null}
    </header>
  )
}

export default LandingHeader
