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
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const responseData = error.response?.data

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
