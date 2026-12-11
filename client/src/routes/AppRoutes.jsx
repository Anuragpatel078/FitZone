import { Route, Routes } from 'react-router-dom'
import PublicOnlyRoute from './PublicOnlyRoute'
import RoleRoute from './RoleRoute'
import {
  MemberDashboardPlaceholder,
} from './RoutePlaceholders'
import OwnerDashboardLayout from '../layouts/OwnerDashboardLayout'
import {
  AccessDeniedPage,
  InternalServerErrorPage,
  MaintenancePage,
  NetworkErrorPage,
  NotFoundPage,
} from '../pages/errors/ErrorPages'
import LandingPage from '../pages/public/landing/LandingPage'
import AboutPage from '../pages/public/about/AboutPage'
import FacilitiesPage from '../pages/public/facilities/FacilitiesPage'
import ContactPage from '../pages/public/contact/ContactPage'
import AuthenticationPage from '../pages/auth/AuthenticationPage'
import MembershipPlansPage from '../pages/public/membership/MembershipPlansPage'
import MembershipCheckoutPage from '../pages/public/membership/MembershipCheckoutPage'
import TrainersPage from '../pages/public/trainers/TrainersPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'
import OwnerDashboardPage from '../pages/owner/OwnerDashboardPage'
import MembersManagementPage from '../pages/owner/members/MembersManagementPage'
import MembershipManagementPage from '../pages/owner/memberships/MembershipManagementPage'
import MembershipPlansManagementPage from '../pages/owner/membership-plans/MembershipPlansManagementPage'
import { ROUTES } from './routeConfig'

function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.home} element={<LandingPage />} />
      <Route path={ROUTES.about} element={<AboutPage />} />
      <Route path={ROUTES.facilities} element={<FacilitiesPage />} />
      <Route path={ROUTES.contact} element={<ContactPage />} />
      <Route
        path={ROUTES.membershipPlans}
        element={<MembershipPlansPage />}
      />
      <Route
        path={ROUTES.checkout}
        element={<MembershipCheckoutPage />}
      />
      <Route
        path={ROUTES.trainers}
        element={<TrainersPage />}
      />
      <Route
        path={ROUTES.login}
        element={
          <PublicOnlyRoute>
            <AuthenticationPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path={ROUTES.register}
        element={
          <PublicOnlyRoute>
            <AuthenticationPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path={ROUTES.forgotPassword}
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path={ROUTES.resetPassword}
        element={
          <PublicOnlyRoute>
            <ResetPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path={ROUTES.ownerDashboard}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout>
              <OwnerDashboardPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerMembers}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout activeItem="Members">
              <MembersManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerMemberships}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Memberships"
              showDashboardDemo={false}
            >
              <MembershipManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerMembershipPlans}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Membership Plans"
              showDashboardDemo={false}
            >
              <MembershipPlansManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.memberDashboard}
        element={
          <RoleRoute allowedRoles={['user']}>
            <MemberDashboardPlaceholder />
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.accessDenied}
        element={<AccessDeniedPage />}
      />
      <Route
        path={ROUTES.notFound}
        element={<NotFoundPage />}
      />
      <Route
        path={ROUTES.internalServerError}
        element={<InternalServerErrorPage />}
      />
      <Route
        path={ROUTES.maintenance}
        element={<MaintenancePage />}
      />
      <Route
        path={ROUTES.networkError}
        element={<NetworkErrorPage />}
      />
      <Route path={ROUTES.unknown} element={<NotFoundPage />} />
    </Routes>
  )
}

export default AppRoutes
