import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth'
import {
  getEmailVerificationRedirect,
  getRoleRedirect,
} from './routeAccess'
import ProtectedRoute from './ProtectedRoute'

function RoleCheck({ allowedRoles, children }) {
  const location = useLocation()
  const { user } = useAuth()
  const redirect = getRoleRedirect(user?.role, allowedRoles)
  const verificationRedirect = getEmailVerificationRedirect(user, location)

  if (redirect) {
    return (
      <Navigate
        to={redirect}
        replace
        state={{ from: location }}
      />
    )
  }

  if (verificationRedirect && allowedRoles.includes('user')) {
    return (
      <Navigate
        to={verificationRedirect.to}
        replace
        state={verificationRedirect.state}
      />
    )
  }

  return children
}

function RoleRoute({ allowedRoles, children }) {
  return (
    <ProtectedRoute>
      <RoleCheck allowedRoles={allowedRoles}>
        {children}
      </RoleCheck>
    </ProtectedRoute>
  )
}

export default RoleRoute
