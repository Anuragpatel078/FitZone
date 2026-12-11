import { useEffect, useState } from 'react'
import {
  BarChart3,
  Bell,
  Building2,
  CreditCard,
  Dumbbell,
  Globe,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Tags,
  Settings,
  Users,
  Wallet,
  X,
  ClipboardCheck,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { ownerDashboardDemoData } from '../data/ownerDashboardDemoData'
import { ROUTES } from '../routes/routeConfig'
import './OwnerDashboard.css'

const navigationItems = [
  {
    label: 'Dashboard',
    icon: LayoutDashboard,
    href: '#overview-stats',
    to: ROUTES.ownerDashboard,
  },
  {
    label: 'Members',
    icon: Users,
    to: ROUTES.ownerMembers,
  },
  {
    label: 'Memberships',
    icon: CreditCard,
    to: ROUTES.ownerMemberships,
  },
  {
    label: 'Membership Plans',
    icon: Tags,
    to: ROUTES.ownerMembershipPlans,
  },
  { label: 'Trainers', icon: Dumbbell, href: '#quick-actions' },
  { label: 'Facilities', icon: Building2 },
  {
    label: 'Attendance',
    icon: ClipboardCheck,
    href: '#recent-attendance',
  },
  {
    label: 'Payments & Revenue',
    icon: Wallet,
    href: '#revenue-analytics',
  },
  { label: 'Website Content', icon: Globe },
  { label: 'Media & Gallery', icon: Images },
  {
    label: 'Reports & Analytics',
    icon: BarChart3,
    href: '#revenue-analytics',
  },
  { label: 'Gym Settings', icon: Settings },
]

function getOwnerName(user) {
  return (
    user?.name
    || user?.fullName
    || [user?.firstName, user?.lastName].filter(Boolean).join(' ')
    || 'Owner'
  )
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function getDashboardDate() {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date())
}

function SidebarNavigation({ activeItem, isDashboardRoute, onNavigate }) {
  return (
    <nav
      aria-label="Owner dashboard navigation"
      className="owner-sidebar__navigation"
    >
      {navigationItems.map((item) => {
        const Icon = item.icon
        const isCurrent = item.label === activeItem

        if (item.to && (!item.href || !isDashboardRoute)) {
          return (
            <Link
              aria-current={isCurrent ? 'location' : undefined}
              className={`owner-sidebar__link${isCurrent ? ' owner-sidebar__link--active' : ''}`}
              key={item.label}
              onClick={() => onNavigate(item.label)}
              to={item.to}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          )
        }

        if (!item.href || !isDashboardRoute) {
          return (
            <span
              aria-disabled="true"
              className="owner-sidebar__link owner-sidebar__link--disabled"
              key={item.label}
              title={isDashboardRoute
                ? 'This management page is not part of the dashboard foundation.'
                : 'Dashboard section navigation is unavailable on this page.'}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </span>
          )
        }

        return (
          <a
            aria-current={isCurrent ? 'location' : undefined}
            className={`owner-sidebar__link${isCurrent ? ' owner-sidebar__link--active' : ''}`}
            href={item.href}
            key={item.label}
            onClick={() => onNavigate(item.label)}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{item.label}</span>
          </a>
        )
      })}
    </nav>
  )
}

function SidebarContents({
  activeItem,
  isDashboardRoute,
  isMobile = false,
  onNavigate,
  onSignOut,
  signOutError,
  isSigningOut,
  onClose,
}) {
  return (
    <>
      <div className="owner-sidebar__top">
        <div className="owner-sidebar__brand-row">
          <Link
            aria-label="FITZONE home"
            className="owner-brand"
            onClick={onClose}
            to="/"
          >
            <svg
              aria-hidden="true"
              className="owner-brand__mark"
              fill="none"
              viewBox="0 0 32 32"
            >
              <rect
                height="28"
                stroke="currentColor"
                strokeWidth="2.5"
                width="28"
                x="2"
                y="2"
              />
              <path
                d="M9 10H23V14H13.5V16.5H20.5V20.5H13.5V24H9V10Z"
                fill="currentColor"
              />
            </svg>
            <span className="owner-brand__name">FITZONE</span>
          </Link>
          <span className="owner-role-badge">Owner</span>
          {isMobile ? (
            <button
              aria-label="Close navigation"
              className="owner-icon-button owner-sidebar__close"
              onClick={onClose}
              type="button"
            >
              <X size={20} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <SidebarNavigation
          activeItem={activeItem}
          isDashboardRoute={isDashboardRoute}
          onNavigate={onNavigate}
        />
      </div>
      <div className="owner-sidebar__footer">
        {signOutError ? (
          <p className="owner-sidebar__error" role="alert">
            Sign out failed. Please try again.
          </p>
        ) : null}
        <button
          className="owner-sidebar__sign-out"
          disabled={isSigningOut}
          onClick={onSignOut}
          type="button"
        >
          <LogOut size={19} aria-hidden="true" />
          <span>{isSigningOut ? 'Signing out…' : 'Sign Out'}</span>
        </button>
      </div>
    </>
  )
}

function OwnerDashboardLayout({
  children,
  activeItem = 'Dashboard',
  showDashboardDemo = true,
}) {
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const [activeNavigation, setActiveNavigation] = useState(activeItem)
  const ownerName = getOwnerName(user)
  const initials = getInitials(ownerName)
  const isDashboardRoute = pathname === ROUTES.ownerDashboard

  useEffect(() => {
    if (!isMobileSidebarOpen) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileSidebarOpen(false)
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMobileSidebarOpen])

  const closeMobileSidebar = () => setIsMobileSidebarOpen(false)

  const handleSectionNavigation = (label) => {
    setActiveNavigation(label)

    if (isMobileSidebarOpen) {
      closeMobileSidebar()
    }
  }

  const handleSignOut = async () => {
    setSignOutError(false)
    setIsSigningOut(true)

    try {
      await logout()
    } catch {
      setSignOutError(true)
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="owner-dashboard-shell">
      <aside className="owner-sidebar">
        <SidebarContents
          activeItem={activeNavigation}
          isDashboardRoute={isDashboardRoute}
          isSigningOut={isSigningOut}
          onNavigate={handleSectionNavigation}
          onSignOut={handleSignOut}
          signOutError={signOutError}
        />
      </aside>

      <div className="owner-workspace">
        <header className="owner-topbar">
          <div className="owner-topbar__heading">
            <button
              aria-expanded={isMobileSidebarOpen}
              aria-label="Open dashboard navigation"
              className="owner-icon-button owner-topbar__menu"
              onClick={() => setIsMobileSidebarOpen(true)}
              type="button"
            >
              <Menu size={21} aria-hidden="true" />
            </button>
            <div className="owner-topbar__welcome">
              <h1>Welcome back, {ownerName}.</h1>
              {showDashboardDemo ? (
                <div className="owner-topbar__meta">
                  <span>
                    {getDashboardDate()} <span aria-hidden="true">·</span>{' '}
                    {ownerDashboardDemoData.clubName}
                  </span>
                  <span
                    className="owner-demo-badge"
                    title="Sample figures only; not connected to live gym data."
                  >
                    {ownerDashboardDemoData.dataLabel.toUpperCase()}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
          <div className="owner-topbar__tools">
            {showDashboardDemo ? (
              <a
                aria-label={`${ownerDashboardDemoData.notificationCount} demo membership expiry alerts`}
                className="owner-icon-button owner-topbar__notifications"
                href="#expiry-alerts"
              >
                <Bell size={20} aria-hidden="true" />
                <span className="owner-topbar__notification-dot" aria-hidden="true" />
              </a>
            ) : null}
            <div className="owner-profile">
              <span aria-hidden="true" className="owner-profile__avatar">
                {initials}
              </span>
              <span className="owner-profile__copy">
                <span>{ownerName}</span>
                <span>Club Owner</span>
              </span>
            </div>
          </div>
        </header>

        <main className="owner-dashboard-main">
          {children}
        </main>
      </div>

      {isMobileSidebarOpen ? (
        <div className="owner-mobile-sidebar" role="presentation">
          <button
            aria-label="Close navigation"
            className="owner-mobile-sidebar__backdrop"
            onClick={closeMobileSidebar}
            type="button"
          />
          <aside
            aria-label="Owner dashboard navigation"
            aria-modal="true"
            className="owner-mobile-sidebar__drawer"
            role="dialog"
          >
            <SidebarContents
              activeItem={activeNavigation}
              isDashboardRoute={isDashboardRoute}
              isMobile
              isSigningOut={isSigningOut}
              onClose={closeMobileSidebar}
              onNavigate={handleSectionNavigation}
              onSignOut={handleSignOut}
              signOutError={signOutError}
            />
          </aside>
        </div>
      ) : null}
    </div>
  )
}

export default OwnerDashboardLayout
