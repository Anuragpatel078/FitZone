import { Navigate } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { getPostLoginRedirect } from './routeAccess'
import RouteLoading from './RouteLoading'

function PublicOnlyRoute({ children }) {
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
        to={getPostLoginRedirect(user.role)}
        replace
      />
    )
  }

  return children
}

export default PublicOnlyRoute
