import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { getProtectedRedirect } from './routeAccess'
import RouteLoading from './RouteLoading'

function ProtectedRoute({ children }) {
  const location = useLocation()
  const {
    isAuthenticated,
    isInitialized,
    isLoading,
  } = useAuth()

  if (!isInitialized || isLoading) {
    return <RouteLoading />
  }

  const redirect = getProtectedRedirect(
    isAuthenticated,
    location,
  )

  if (redirect) {
    return (
      <Navigate
        to={redirect.to}
        replace
        state={redirect.state}
      />
    )
  }

  return children
}

export default ProtectedRoute
