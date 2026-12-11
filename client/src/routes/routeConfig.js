export const ROUTES = Object.freeze({
  home: '/',
  about: '/about',
  facilities: '/facilities',
  contact: '/contact',
  login: '/login',
  register: '/register',
  membershipPlans: '/plans',
  checkout: '/checkout/:planId',
  trainers: '/trainers',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  ownerDashboard: '/owner/dashboard',
  ownerMembers: '/owner/members',
  ownerMemberships: '/owner/memberships',
  ownerMembershipPlans: '/owner/membership-plans',
  memberDashboard: '/dashboard',
  accessDenied: '/403',
  notFound: '/404',
  unknown: '*',
  internalServerError: '/500',
  maintenance: '/maintenance',
  networkError: '/network-error',
})

export const DASHBOARD_BY_ROLE = Object.freeze({
  owner: ROUTES.ownerDashboard,
  user: ROUTES.memberDashboard,
})

export const ROUTE_GROUPS = Object.freeze({
  public: [
    ROUTES.home,
    ROUTES.about,
    ROUTES.facilities,
    ROUTES.contact,
    ROUTES.membershipPlans,
    ROUTES.checkout,
    ROUTES.trainers,
  ],
  authentication: [
    ROUTES.login,
    ROUTES.register,
    ROUTES.forgotPassword,
    ROUTES.resetPassword,
  ],
  owner: [
    ROUTES.ownerDashboard,
    ROUTES.ownerMembers,
    ROUTES.ownerMemberships,
    ROUTES.ownerMembershipPlans,
  ],
  member: [ROUTES.memberDashboard],
  errors: [
    ROUTES.accessDenied,
    ROUTES.notFound,
    ROUTES.internalServerError,
    ROUTES.maintenance,
    ROUTES.networkError,
  ],
})
