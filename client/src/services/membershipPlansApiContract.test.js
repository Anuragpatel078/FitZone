import { formatPrice } from '../utils/price.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMembershipPlanDetailsPath,
  buildMembershipPlanListParams,
  buildMembershipPlanWritePayload,
  getMembershipPlanErrorMessage,
  getMembershipPlanFieldErrors,
  isHistoricalMembershipPlanConflict,
  mapMembershipPlanResponse,
  mapMembershipPlansListResponse,
  MEMBERSHIP_PLANS_API_PATH,
} from './membershipPlansApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const plan = {
  id: 'plan-id',
  name: 'Strength',
  description: 'Open gym access',
  duration: 30,
  price: 999,
  features: ['Weight room'],
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  gym: 'must-not-be-mapped',
  internalNote: 'must-not-be-mapped',
}

test('builds supported owner plan list query parameters only', () => {
  assert.equal(MEMBERSHIP_PLANS_API_PATH, '/membership-plans')
  assert.deepEqual(
    buildMembershipPlanListParams({
      page: 2,
      limit: 12,
      search: '  strength ',
      isActive: false,
      gymId: 'must-not-be-sent',
    }),
    { page: 2, limit: 12, search: 'strength', isActive: 'false' },
  )
  assert.deepEqual(
    buildMembershipPlanListParams({
      page: 1,
      limit: 12,
      search: ' ',
      isActive: undefined,
    }),
    { page: 1, limit: 12 },
  )
})

test('maps plan lists to safe fields and preserves server pagination', () => {
  const result = mapMembershipPlansListResponse({
    success: true,
    data: {
      plans: [plan],
      pagination: {
        page: 1,
        limit: 12,
        total: 1,
        totalPages: 1,
        internal: 'must-not-be-mapped',
      },
    },
  })

  assert.deepEqual(result, {
    plans: [{
      id: plan.id,
      name: plan.name,
      description: plan.description,
      duration: plan.duration,
      price: plan.price,
      features: plan.features,
      isActive: plan.isActive,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    }],
    pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
  })
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('maps detail, creation, and update responses to the plan contract', () => {
  const result = mapMembershipPlanResponse({
    success: true,
    data: { plan },
  })

  assert.equal(result.plan.name, 'Strength')
  assert.equal(result.plan.id, 'plan-id')
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('creation payload accepts only backend-supported plan fields', () => {
  const features = ['Open gym access']
  const payload = buildMembershipPlanWritePayload({
    name: 'Strength',
    description: 'All-day access',
    duration: 30,
    price: 999,
    features,
    isActive: true,
    gymId: 'must-not-be-sent',
    isFeatured: true,
    personalTrainingSessions: 4,
  })

  assert.deepEqual(payload, {
    name: 'Strength',
    description: 'All-day access',
    duration: 30,
    price: 999,
    features,
    isActive: true,
  })
  assert.notEqual(payload.features, features)
})

test('update and availability payloads preserve partial fields and false values', () => {
  assert.deepEqual(
    buildMembershipPlanWritePayload({
      name: 'Strength Plus',
      price: 0.01,
      gymId: 'must-not-be-sent',
    }),
    { name: 'Strength Plus', price: 0.01 },
  )
  assert.deepEqual(
    buildMembershipPlanWritePayload({ isActive: false }),
    { isActive: false },
  )
})

test('encodes detail IDs as a single endpoint path segment', () => {
  assert.equal(
    buildMembershipPlanDetailsPath('plan/id'),
    '/membership-plans/plan%2Fid',
  )
})

test('maps API authorization, conflict, unavailable, and field errors', () => {
  assert.match(
    getMembershipPlanErrorMessage({ statusCode: 401 }),
    /session has expired/i,
  )
  assert.match(
    getMembershipPlanErrorMessage({ statusCode: 403 }),
    /permission/i,
  )
  assert.match(
    getMembershipPlanErrorMessage({ statusCode: 404 }, 'detail'),
    /not found/i,
  )
  assert.match(
    getMembershipPlanErrorMessage({ statusCode: 404 }, 'mutation'),
    /gym context/i,
  )
  assert.equal(
    getMembershipPlanErrorMessage({
      statusCode: 409,
      message: 'Plan details cannot be changed.',
    }),
    'Plan details cannot be changed.',
  )
  assert.equal(
    getMembershipPlanErrorMessage({
      statusCode: 501,
      message: 'Plan operation unavailable.',
    }),
    'Plan operation unavailable.',
  )
  assert.deepEqual(
    getMembershipPlanFieldErrors({
      errors: [
        { field: 'duration', message: 'Must be a positive whole number.' },
        { field: 'features.0', message: 'Feature is too long.' },
        { field: 'gym', message: 'Must not be exposed.' },
      ],
    }),
    {
      duration: 'Must be a positive whole number.',
      features: 'Feature is too long.',
    },
  )
  assert.equal(
    isHistoricalMembershipPlanConflict({
      statusCode: 409,
      message: 'Plan details cannot be changed after memberships reference this plan.',
    }),
    true,
  )
  assert.equal(
    isHistoricalMembershipPlanConflict({
      statusCode: 409,
      message: 'A plan with this name already exists.',
    }),
    false,
  )
})

test('membership plan page is registered as an owner-only route', () => {
  assert.equal(ROUTES.ownerMembershipPlans, '/owner/membership-plans')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerMembershipPlans), true)
})

test('plan writes reject invalid paise and prices retain both decimal digits', () => {
  for (const price of [0, 1.001, -5, NaN, '2']) {
    assert.throws(() => buildMembershipPlanWritePayload({ price }), /positive price/)
  }
  assert.equal(formatPrice(999.49), '₹999.49')
  assert.equal(formatPrice(9.1), '₹9.10')
})
