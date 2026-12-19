import {
  DASHBOARD_BY_ROLE,
  ROUTES,
  ROUTE_GROUPS,
} from './routeConfig.js'

const supportedRoles = ['owner', 'user']

export const getProtectedRedirect = (
  isAuthenticated,
  location,
) => {
  if (isAuthenticated) {
    return null
  }

  return {
    to: ROUTES.login,
    state: { from: location },
  }
}

export const getRoleRedirect = (
  userRole,
  allowedRoles,
) => {
  const validAllowedRoles = allowedRoles.filter((role) =>
    supportedRoles.includes(role),
  )

  if (
    !supportedRoles.includes(userRole) ||
    !validAllowedRoles.includes(userRole)
  ) {
    return ROUTES.accessDenied
  }

  return null
}

export const getEmailVerificationRedirect = (user, location) => {
  if (user?.role !== 'user' || user.isEmailVerified === true) {
    return null
  }

  return {
    to: ROUTES.verifyEmail,
    state: {
      verificationRequired: true,
      email: typeof user.email === 'string' ? user.email : '',
      from: location,
    },
  }
}

export const getPostLoginRedirect = (userRole, requestedLocation) => {
  const defaultDestination = DASHBOARD_BY_ROLE[userRole] ?? ROUTES.home
  const requestedPath = requestedLocation?.pathname
  const allowedRoutes = userRole === 'user'
    ? ROUTE_GROUPS.member
    : ROUTE_GROUPS[userRole]

  if (
    typeof requestedPath === 'string'
    && (
      (allowedRoutes?.includes(requestedPath) && !requestedPath.includes(':'))
      || (userRole === 'user' && /^\/checkout\/[a-f\d]{24}$/i.test(requestedPath))
      || (allowedRoutes?.includes(ROUTES.invoiceDetail)
        && /^\/invoices\/FZ-\d{4}-[A-Z0-9]+$/.test(requestedPath))
    )
  ) {
    return {
      pathname: requestedPath,
      search: typeof requestedLocation.search === 'string'
        ? requestedLocation.search
        : '',
      hash: typeof requestedLocation.hash === 'string'
        ? requestedLocation.hash
        : '',
    }
  }

  return defaultDestination
}
