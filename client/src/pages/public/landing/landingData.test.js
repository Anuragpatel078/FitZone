import assert from 'node:assert/strict'
import test from 'node:test'
import { resolvePublicGymDetails } from './contactDetails.js'

const gymFallback = {
  name: 'FITZONE',
  address: 'Example Road',
  phone: '+91 00 0000 0000',
  email: 'club@example.test',
  hours: 'Daily',
}

test('configured public gym contact details override untrusted fallback values', () => {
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
    }, gymFallback),
    {
      ...gymFallback,
      email: 'info@gym.example',
      phone: '+91 22 1234 5678',
      address: '10 Main Street, Suite 2, Mumbai, Maharashtra, 400001, India',
      hours: null,
    },
  )
})

test('unconfigured public contact fields are honestly marked unavailable', () => {
  assert.deepEqual(
    resolvePublicGymDetails(null, gymFallback),
    { ...gymFallback, address: null, phone: null, email: null, hours: null },
  )
})
