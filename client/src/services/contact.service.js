import apiClient from './apiClient.js'
import { withCsrf } from './csrf.service.js'

export const createContactIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, '')
  }
  throw new Error('Secure contact submission retries are not supported in this browser.')
}

export const createContactSubmissionService = ({
  client = apiClient,
  csrfRequest = withCsrf,
} = {}) => ({
  submit(payload, idempotencyKey = createContactIdempotencyKey()) {
    return csrfRequest((csrfToken) =>
      client.post('/contact', payload, {
        headers: {
          'X-CSRF-Token': csrfToken,
          'Idempotency-Key': idempotencyKey,
        },
      }),
    )
  },
})

const contactSubmissionService = createContactSubmissionService()

export const submitContactMessage = (payload, idempotencyKey) =>
  contactSubmissionService.submit(payload, idempotencyKey)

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
    return 'Your message could not be delivered right now. Please try again later.'
  }
  if (error?.statusCode === 409) {
    return 'This submission is already being processed. Please wait before trying again.'
  }
  return 'We could not send your message. Check the details and try again.'
}
