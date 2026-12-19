import apiClient from './apiClient.js'
import { withCsrf } from './csrf.service.js'

const createIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, '')
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .padEnd(32, 'a')
    .slice(0, 128)
}

export const submitContactMessage = async (payload) => {
  const idempotencyKey = createIdempotencyKey()

  return withCsrf((csrfToken) =>
    apiClient.post('/contact', payload, {
      headers: {
        'X-CSRF-Token': csrfToken,
        'Idempotency-Key': idempotencyKey,
      },
    }),
  )
}

export const mapContactSubmissionResponse = (response) => {
  const data = response?.data
  if (
    !response
    || typeof data !== 'object'
    || data.submitted !== true
    || typeof data.duplicate !== 'boolean'
  ) {
    throw new Error('Invalid contact submission response.')
  }

  return {
    duplicate: data.duplicate,
  }
}

export const getContactSubmissionErrorMessage = (error) => {
  if (error?.statusCode === 429) {
    return 'Too many messages have been sent recently. Please try again later.'
  }
  if (error?.statusCode === 503) {
    return 'Your message could not be delivered right now. Please try again later or contact the club by phone.'
  }
  if (error?.statusCode === 409) {
    return 'This submission is already being processed. Please wait before trying again.'
  }
  return 'We could not send your message. Check the details and try again.'
}
