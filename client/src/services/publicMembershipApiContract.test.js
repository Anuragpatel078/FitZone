import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPublicMembershipPlanDetailsPath,
  getPublicMembershipErrorMessage,
  mapPublicMembershipPlanResponse,
  mapPublicMembershipPlansResponse,
  PUBLIC_MEMBERSHIP_PLANS_API_PATH,
} from './publicMembershipApiContract.js'

const publicPlan = {
  id: '507f1f77bcf86cd799439011',
  name: 'Strength 30',
  description: 'Thirty days of gym access.',
  duration: 30,
  price: 999,
  features: ['Gym floor access'],
  isActive: true,
  gym: 'must-not-be-mapped',
  owner: 'must-not-be-mapped',
  internalNote: 'must-not-be-mapped',
}

test('public plan list preserves the public page contract and safe fields', () => {
  const plans = mapPublicMembershipPlansResponse({
    success: true,
    data: { plans: [publicPlan] },
  })

  assert.equal(PUBLIC_MEMBERSHIP_PLANS_API_PATH, '/public/membership-plans')
  assert.deepEqual(plans, [{
    id: publicPlan.id,
    name: publicPlan.name,
    description: publicPlan.description,
    duration: 30,
    durationLabel: '30 days',
    price: 999,
    features: ['Gym floor access'],
    isActive: true,
    popular: false,
  }])
  assert.equal(JSON.stringify(plans).includes('must-not-be-mapped'), false)
})

test('public list accepts an honest empty result', () => {
  assert.deepEqual(
    mapPublicMembershipPlansResponse({
      success: true,
      data: { plans: [] },
    }),
    [],
  )
})

test('checkout details use a single encoded plan ID and the same safe plan mapping', () => {
  const result = mapPublicMembershipPlanResponse({
    success: true,
    data: { plan: publicPlan },
  })

  assert.equal(
    buildPublicMembershipPlanDetailsPath('plan/id'),
    '/public/membership-plans/plan%2Fid',
  )
  assert.equal(result.plan.id, publicPlan.id)
  assert.equal(result.plan.durationLabel, '30 days')
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('rejects invalid API payloads instead of replacing valid data with malformed values', () => {
  assert.throws(
    () => mapPublicMembershipPlansResponse({
      success: true,
      data: { plans: [{ ...publicPlan, isActive: false }] },
    }),
    /Invalid public membership plan/,
  )
  assert.throws(
    () => mapPublicMembershipPlansResponse({
      success: true,
      data: { plans: [{ ...publicPlan, duration: 0 }] },
    }),
    /Invalid public membership plan/,
  )
  assert.throws(
    () => mapPublicMembershipPlansResponse({
      success: true,
      data: { plans: [{ ...publicPlan, features: [''] }] },
    }),
    /Invalid public membership plan/,
  )
  assert.throws(
    () => mapPublicMembershipPlansResponse({
      success: false,
      data: { plans: [] },
    }),
    /Invalid public membership plans response/,
  )
})

test('maps invalid IDs, unavailable plans, and catalog errors honestly', () => {
  assert.match(
    getPublicMembershipErrorMessage({ statusCode: 400 }, 'detail'),
    /link is invalid/i,
  )
  assert.match(
    getPublicMembershipErrorMessage({ statusCode: 404 }, 'detail'),
    /unavailable/i,
  )
  assert.match(
    getPublicMembershipErrorMessage({ statusCode: 409 }),
    /catalog is currently unavailable/i,
  )
  assert.match(
    getPublicMembershipErrorMessage({ statusCode: 503 }),
    /could not be loaded/i,
  )
})
