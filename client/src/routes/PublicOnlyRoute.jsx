import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { getPostLoginRedirect } from './routeAccess'
import RouteLoading from './RouteLoading'

function PublicOnlyRoute({ children }) {
  const location = useLocation()
  const {
    user,
    isAuthenticated,
    isInitialized,
    isLoading,
  } = useAuth()

  if (!isInitialized || isLoading) {
    return <RouteLoading />
  }

  if (isAuthenticated) {
    return (
      <Navigate
        to={getPostLoginRedirect(user.role, location.state?.from)}
        replace
      />
    )
  }

  return children
}

export default PublicOnlyRoute
