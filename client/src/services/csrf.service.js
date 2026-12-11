import apiClient from './apiClient.js'

let csrfToken
let csrfRequest

export const getCsrfToken = async () => {
  if (csrfToken) {
    return csrfToken
  }

  if (!csrfRequest) {
    csrfRequest = apiClient
      .get('/auth/csrf-token')
      .then((response) => {
        csrfToken = response.data.csrfToken
        return csrfToken
      })
      .finally(() => {
        csrfRequest = undefined
      })
  }

  return csrfRequest
}

export const clearCsrfToken = () => {
  csrfToken = undefined
}

export const withCsrf = async (requestFactory) => {
  const token = await getCsrfToken()

  try {
    return await requestFactory(token)
  } catch (error) {
    if (error.statusCode !== 403) {
      throw error
    }

    clearCsrfToken()
    const refreshedToken = await getCsrfToken()

    return requestFactory(refreshedToken)
  }
}
