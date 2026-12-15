import { API_BASE_URL } from '../config/env.js'

export const resolveMediaUrl = (
  value,
  apiBaseUrl = API_BASE_URL,
  pageOrigin = globalThis.location?.origin || 'http://localhost',
) => {
  if (typeof value !== 'string' || !value.startsWith('/uploads/')) {
    return value
  }

  try {
    const apiOrigin = new URL(apiBaseUrl, pageOrigin).origin
    const resolvedUrl = new URL(value, apiOrigin)

    return resolvedUrl.origin === apiOrigin
      && resolvedUrl.pathname.startsWith('/uploads/')
      ? resolvedUrl.toString()
      : value
  } catch {
    return value
  }
}
