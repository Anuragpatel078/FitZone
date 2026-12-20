import assert from 'node:assert/strict'
import test from 'node:test'
import { isValidPhoneNumber, normalizePhoneNumber } from './phone.js'

test('phone normalization matches the server character and digit limits', () => {
  assert.equal(normalizePhoneNumber(' +1 (415) 555-2671 '), '+1 (415) 555-2671')
  assert.equal(isValidPhoneNumber('+1 (415) 555-2671'), true)
  assert.equal(isValidPhoneNumber('+1 (2 3 4 5 6 7 8 9 0)'), false)
  assert.equal(isValidPhoneNumber('123456'), false)
})
