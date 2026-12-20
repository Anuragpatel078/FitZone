import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createContactSubmissionService,
  createContactIdempotencyKey,
  getContactSubmissionErrorMessage,
  mapContactSubmissionResponse,
  submitContactMessage,
} from './contact.service.js'

test("contact success responses require submitted confirmation", () => {
  assert.deepEqual(
    mapContactSubmissionResponse({
      data: { submitted: true, duplicate: false },
    }),
    { duplicate: false },
  )
  assert.deepEqual(
    mapContactSubmissionResponse({
      data: { submitted: true, duplicate: true },
    }),
    { duplicate: true },
  )
  assert.throws(
    () => mapContactSubmissionResponse({
      data: { submitted: false, duplicate: false },
    }),
  )
})

test("contact failure states provide useful accessible guidance", () => {
  assert.match(
    getContactSubmissionErrorMessage({ statusCode: 429 }),
    /try again later/i,
  )
  assert.match(
    getContactSubmissionErrorMessage({ statusCode: 503 }),
    /could not be delivered/i,
  )
  assert.match(
    getContactSubmissionErrorMessage({ statusCode: 409 }),
    /already being processed/i,
  )
  assert.match(
    getContactSubmissionErrorMessage({ statusCode: 400 }),
    /check the details/i,
  )
})

test("contact retries accept a stable caller-owned idempotency key", async () => {
  const key = createContactIdempotencyKey()
  assert.match(key, /^[a-f\d]{32}$/i)
  const requests = []
  const service = createContactSubmissionService({
    client: {
      post: async (...args) => {
        requests.push(args)
        return { data: { submitted: true, duplicate: false } }
      },
    },
    csrfRequest: (callback) => callback('csrf-test'),
  })

  await service.submit({ message: 'same content' }, key)
  await service.submit({ message: 'same content' }, key)
  assert.equal(requests.length, 2)
  assert.equal(requests[0][2].headers['Idempotency-Key'], key)
  assert.equal(requests[1][2].headers['Idempotency-Key'], key)
  assert.equal(typeof submitContactMessage, 'function')
})
