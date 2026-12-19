import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getContactSubmissionErrorMessage,
  mapContactSubmissionResponse,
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
