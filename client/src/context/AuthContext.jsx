import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
} from '../services/auth.service'
import { ApiClientError } from '../services/apiClient'
import { clearCsrfToken } from '../services/csrf.service'
import AuthContext from './authContext'

const getResponseUser = (response) => {
  const user = response?.data?.user

  if (!user || !['owner', 'user'].includes(user.role)) {
    throw new ApiClientError(
      'The authentication response was invalid.',
      500,
    )
  }

  return user
}

const loadSession = async () => {
  try {
    const response = await getCurrentUser()

    return {
      user: getResponseUser(response),
      error: null,
    }
  } catch (error) {
    if (error instanceof ApiClientError && error.statusCode === 401) {
      return {
        user: null,
        error: null,
      }
    }

    return {
      user: null,
      error,
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isInitialized, setIsInitialized] = useState(false)
  const [error, setError] = useState(null)
  const initializationPromiseRef = useRef(null)

  const applySession = useCallback((session) => {
    setUser(session.user)
    setError(session.error)
    setIsInitialized(true)
    setIsLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    if (!initializationPromiseRef.current) {
      initializationPromiseRef.current = loadSession()
    }

    initializationPromiseRef.current.then((session) => {
      if (active) {
        applySession(session)
      }
    })

    return () => {
      active = false
    }
  }, [applySession])

  const login = useCallback(async (credentials) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await loginRequest(credentials)
      const nextUser = getResponseUser(response)

      setUser(nextUser)
      setIsInitialized(true)
      return nextUser
    } catch (loginError) {
      setError(loginError)
      throw loginError
    } finally {
      setIsLoading(false)
    }
  }, [])

  const register = useCallback(async (userData) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await registerRequest(userData)
      const nextUser = getResponseUser(response)

      setUser(nextUser)
      setIsInitialized(true)
      return nextUser
    } catch (registrationError) {
      setError(registrationError)
      throw registrationError
    } finally {
      setIsLoading(false)
    }
  }, [])

  const refreshUser = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true)
    }

    setError(null)

    try {
      const session = await loadSession()

      if (session.error) {
        setUser(null)
        setError(session.error)
        setIsInitialized(true)
        throw session.error
      }

      setUser(session.user)
      setIsInitialized(true)
      return session.user
    } finally {
      if (!silent) {
        setIsLoading(false)
      }
    }
  }, [])

  const logout = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      await logoutRequest()
    } catch (logoutError) {
      setError(logoutError)
      throw logoutError
    } finally {
      clearCsrfToken()
      setUser(null)
      setIsInitialized(true)
      setIsLoading(false)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isInitialized,
      error,
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      isLoading,
      isInitialized,
      error,
      login,
      register,
      logout,
      refreshUser,
    ],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
