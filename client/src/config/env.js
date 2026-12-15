const API_BASE_PATH = '/api/v1'
const DEVELOPMENT_API_BASE_URL =
  import.meta.env?.DEV === true
    ? 'http://localhost:5000/api/v1'
    : undefined

export const resolveApiBaseUrl = ({
  configuredUrl,
  isProduction = false,
  developmentApiUrl = DEVELOPMENT_API_BASE_URL,
} = {}) => {
  const configuredApiUrl =
    typeof configuredUrl === 'string' ? configuredUrl.trim() : ''
  const apiUrl =
    configuredApiUrl ||
    (isProduction ? API_BASE_PATH : developmentApiUrl || API_BASE_PATH)

  if (apiUrl.startsWith('/')) {
    const normalizedPath = apiUrl.replace(/\/+$/, '')

    if (
      apiUrl.startsWith('//') ||
      normalizedPath !== API_BASE_PATH ||
      /[?#\s]/.test(apiUrl)
    ) {
      throw new Error(
        'VITE_API_BASE_URL must use the /api/v1 same-origin API path.',
      )
    }

    return API_BASE_PATH
  }

  let parsedUrl
  try {
    parsedUrl = new URL(apiUrl)
  } catch {
    throw new Error(
      'VITE_API_BASE_URL must be a valid HTTP(S) URL or the /api/v1 path.',
    )
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('VITE_API_BASE_URL must use HTTP or HTTPS.')
  }

  const normalizedPath = parsedUrl.pathname.replace(/\/+$/, '')
  if (
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash ||
    normalizedPath !== API_BASE_PATH
  ) {
    throw new Error(
      'VITE_API_BASE_URL must end at /api/v1 and contain no credentials, query, or fragment.',
    )
  }

  if (isProduction) {
    if (parsedUrl.protocol !== 'https:') {
      throw new Error('Production API URLs must use HTTPS.')
    }

    throw new Error(
      'Production API requests must use the same-origin /api/v1 proxy path.',
    )
  }

  return `${parsedUrl.origin}${API_BASE_PATH}`
}

export const API_BASE_URL = resolveApiBaseUrl({
  configuredUrl: import.meta.env?.VITE_API_BASE_URL,
  isProduction: import.meta.env?.PROD === true,
})
