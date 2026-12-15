import assert from 'node:assert/strict'
import test from 'node:test'
import { resolvePublicGymDetails } from './contactDetails.js'

const fallbackGym = {
  address: 'Example Road',
  phone: '+91 00 0000 0000',
  email: 'club@example.test',
  hours: 'Daily',
}

test('public gym contact details override demo values while retaining other defaults', () => {
  assert.deepEqual(
    resolvePublicGymDetails({
      email: 'info@gym.example',
      phone: '+91 22 1234 5678',
      address: {
        line1: '10 Main Street',
        line2: 'Suite 2',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
        country: 'India',
      },
    }, fallbackGym),
    {
      ...fallbackGym,
      email: 'info@gym.example',
      phone: '+91 22 1234 5678',
      address: '10 Main Street, Suite 2, Mumbai, Maharashtra, 400001, India',
    },
  )
})

test('unconfigured public contact fields keep the existing presentation fallback', () => {
  assert.deepEqual(
    resolvePublicGymDetails(null, fallbackGym),
    fallbackGym,
  )
})
