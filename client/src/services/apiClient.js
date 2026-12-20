import axios from 'axios'
import { API_BASE_URL } from '../config/env.js'

export class ApiClientError extends Error {
  constructor(message, statusCode, errors = []) {
    super(message)
    this.name = 'ApiClientError'
    this.statusCode = statusCode
    this.errors = errors
  }
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  allowAbsoluteUrls: false,
  headers: {
    'Content-Type': 'application/json',
  },
})

const sessionErrors = new Set([
  'Authentication required.',
  'Invalid or expired authentication token.',
  'Invalid authentication token.',
  'Account is unavailable.',
  'Authentication token is no longer valid.',
  'Authentication session is no longer valid.',
])

const listeners = new Set()
let sessionVersion = 0

export const onSessionExpired = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const advanceSession = () => {
  sessionVersion += 1
}

apiClient.interceptors.request.use((config) => {
  config.sessionVersion = sessionVersion
  return config
})

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const responseData = error.response?.data
    if (
      error.response?.status === 401
      && sessionErrors.has(responseData?.message)
      && error.config?.sessionVersion === sessionVersion
    ) {
      advanceSession()
      listeners.forEach((listener) => listener())
    }

    return Promise.reject(
      new ApiClientError(
        responseData?.message || 'Unable to complete the request.',
        error.response?.status,
        responseData?.errors ?? [],
      ),
    )
  },
)

export default apiClient
