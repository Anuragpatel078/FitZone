import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { getRoleRedirect } from './routeAccess'
import ProtectedRoute from './ProtectedRoute'

function RoleCheck({ allowedRoles, children }) {
  const location = useLocation()
  const { user } = useAuth()
  const redirect = getRoleRedirect(user?.role, allowedRoles)

  if (redirect) {
    return (
      <Navigate
        to={redirect}
        replace
        state={{ from: location }}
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
