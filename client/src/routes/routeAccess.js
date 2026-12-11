import {
  DASHBOARD_BY_ROLE,
  ROUTES,
} from './routeConfig'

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

export const getPostLoginRedirect = (userRole) =>
  DASHBOARD_BY_ROLE[userRole] ?? ROUTES.home
