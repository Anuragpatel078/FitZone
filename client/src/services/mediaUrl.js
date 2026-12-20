import { API_BASE_URL } from '../config/env.js'

export const resolveMediaUrl = (
  value,
  apiBaseUrl = API_BASE_URL,
  pageOrigin = globalThis.location?.origin,
) => {
  if (typeof value !== 'string' || !value.startsWith('/uploads/')) {
    return value
  }

  try {
    if (/\\|%(2f|5c|25)/i.test(value)) return ''
    const apiOrigin = new URL(apiBaseUrl, pageOrigin).origin
    const resolvedUrl = new URL(value, apiOrigin)

    return resolvedUrl.origin === apiOrigin
      && resolvedUrl.pathname.startsWith('/uploads/')
      ? resolvedUrl.toString()
      : ''
  } catch {
    return ''
  }
}
