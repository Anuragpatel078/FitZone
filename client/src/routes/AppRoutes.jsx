import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import PublicOnlyRoute from './PublicOnlyRoute'
import RoleRoute from './RoleRoute'
import RouteLoading from './RouteLoading'
import OwnerDashboardLayout from '../layouts/OwnerDashboardLayout'
import {
  AccessDeniedPage,
  InternalServerErrorPage,
  MaintenancePage,
  NetworkErrorPage,
  NotFoundPage,
} from '../pages/errors/ErrorPages'
import { ROUTES } from './routeConfig'

const LandingPage = lazy(() => import('../pages/public/landing/LandingPage'))
const AboutPage = lazy(() => import('../pages/public/about/AboutPage'))
const FacilitiesPage = lazy(() => import('../pages/public/facilities/FacilitiesPage'))
const ContactPage = lazy(() => import('../pages/public/contact/ContactPage'))
const AuthenticationPage = lazy(() => import('../pages/auth/AuthenticationPage'))
const MembershipPlansPage = lazy(() =>
  import('../pages/public/membership/MembershipPlansPage'),
)
const MembershipCheckoutPage = lazy(() =>
  import('../pages/public/membership/MembershipCheckoutPage'),
)
const TrainersPage = lazy(() => import('../pages/public/trainers/TrainersPage'))
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage'),
)
const VerifyEmailPage = lazy(() =>
  import('../pages/auth/VerifyEmailPage'),
)
const ResetPasswordPage = lazy(() =>
  import('../pages/auth/ResetPasswordPage'),
)
const OwnerDashboardPage = lazy(() =>
  import('../pages/owner/OwnerDashboardPage'),
)
const MembersManagementPage = lazy(() =>
  import('../pages/owner/members/MembersManagementPage'),
)
const MembershipManagementPage = lazy(() =>
  import('../pages/owner/memberships/MembershipManagementPage'),
)
const MembershipPlansManagementPage = lazy(() =>
  import('../pages/owner/membership-plans/MembershipPlansManagementPage'),
)
const TrainerManagementPage = lazy(() =>
  import('../pages/owner/trainers/TrainerManagementPage'),
)
const AttendanceManagementPage = lazy(() =>
  import('../pages/owner/attendance/AttendanceManagementPage'),
)
const ReportsManagementPage = lazy(() =>
  import('../pages/owner/reports/ReportsManagementPage'),
)
const OwnerSettingsPage = lazy(() =>
  import('../pages/owner/settings/OwnerSettingsPage'),
)
const OwnerCmsPage = lazy(() =>
  import('../pages/owner/cms/OwnerCmsPage'),
)
const MemberDashboardPage = lazy(() =>
  import('../pages/member/MemberDashboardPage'),
)
const MemberProfilePage = lazy(() =>
  import('../pages/member/MemberProfilePage'),
)
const InvoicePage = lazy(() =>
  import('../pages/shared/InvoicePage'),
)

function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoading />}>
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
        element={<ForgotPasswordPage />}
      />
      <Route
        path={ROUTES.verifyEmail}
        element={<VerifyEmailPage />}
      />
      <Route
        path={ROUTES.resetPassword}
        element={<ResetPasswordPage />}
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
            >
              <MembershipPlansManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerTrainers}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Trainers"
            >
              <TrainerManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerAttendance}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Attendance"
            >
              <AttendanceManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerReports}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Reports & Analytics"
            >
              <ReportsManagementPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerSettings}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Gym Settings"
            >
              <OwnerSettingsPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.ownerCms}
        element={
          <RoleRoute allowedRoles={['owner']}>
            <OwnerDashboardLayout
              activeItem="Website Content"
            >
              <OwnerCmsPage />
            </OwnerDashboardLayout>
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.memberDashboard}
        element={
          <RoleRoute allowedRoles={['user']}>
            <MemberDashboardPage />
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.memberProfile}
        element={
          <RoleRoute allowedRoles={['user']}>
            <MemberProfilePage />
          </RoleRoute>
        }
      />
      <Route
        path={ROUTES.invoiceDetail}
        element={
          <RoleRoute allowedRoles={['user', 'owner']}>
            <InvoicePage />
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
    </Suspense>
  )
}

export default AppRoutes
