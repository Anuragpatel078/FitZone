const apiBaseUrl =
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
const isSameOriginApiPath =
  typeof apiBaseUrl === 'string' &&
  /^\/(?!\/)[^\s?#]*$/.test(apiBaseUrl)

if (!isSameOriginApiPath) {
  try {
    const parsedUrl = new URL(apiBaseUrl)

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Unsupported API protocol.')
    }
  } catch {
    throw new Error(
      'VITE_API_BASE_URL must be an HTTP(S) URL or a root-relative API path.',
    )
  }
}

export const API_BASE_URL = apiBaseUrl.replace(/\/+$/, '')
