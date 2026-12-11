import apiClient from './apiClient'
import { withCsrf } from './csrf.service'

export const register = (payload) =>
  apiClient.post('/auth/register', payload)

export const login = (payload) =>
  apiClient.post('/auth/login', payload)

export const getCurrentUser = () =>
  apiClient.get('/auth/me')

export const logout = () =>
  withCsrf((csrfToken) =>
    apiClient.post('/auth/logout', undefined, {
      headers: { 'X-CSRF-Token': csrfToken },
    }),
  )

export const forgotPassword = (payload) =>
  apiClient.post('/auth/forgot-password', payload)

export const resetPassword = (payload) =>
  apiClient.post('/auth/reset-password', payload)

export const changePassword = (payload) =>
  withCsrf((csrfToken) =>
    apiClient.patch('/auth/change-password', payload, {
      headers: { 'X-CSRF-Token': csrfToken },
    }),
  )

export const verifyEmail = (token) =>
  apiClient.get('/auth/verify-email', {
    params: { token },
  })

export const resendVerification = (payload) =>
  apiClient.post('/auth/resend-verification', payload)
