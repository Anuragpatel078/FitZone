import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMembershipDetailsPath,
  buildMembershipListParams,
  getMembershipErrorMessage,
  mapMembershipDetailsResponse,
  mapMembershipsListResponse,
} from './membershipsApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const membership = {
  id: 'membership-id',
  status: 'pending',
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-01-31T00:00:00.000Z',
  createdAt: '2025-12-31T00:00:00.000Z',
  updatedAt: '2025-12-31T00:00:00.000Z',
  gym: 'must-not-be-mapped',
}

const member = {
  id: 'member-id',
  name: 'Test Member',
  email: 'member@example.test',
  phone: null,
  profileImage: null,
  password: 'must-not-be-mapped',
  tokenVersion: 4,
}

const plan = {
  id: 'plan-id',
  name: 'Monthly',
  duration: 30,
  price: 999,
  isActive: true,
  gym: 'must-not-be-mapped',
}

const paymentSummary = {
  amount: 999,
  currency: 'INR',
  status: 'completed',
  createdAt: '2026-01-01T00:00:00.000Z',
  razorpayPaymentId: 'must-not-be-mapped',
}

test('builds only backend-supported membership list parameters', () => {
  assert.deepEqual(
    buildMembershipListParams({
      page: 2,
      limit: 20,
      search: '  member ',
      membershipStatus: 'active',
      membershipPlanId: 'plan-id',
      gymId: 'must-not-be-sent',
    }),
    {
      page: 2,
      limit: 20,
      search: 'member',
      membershipStatus: 'active',
      membershipPlanId: 'plan-id',
    },
  )

  assert.deepEqual(
    buildMembershipListParams({
      page: 1,
      limit: 20,
      search: '  ',
      membershipStatus: 'all',
      membershipPlanId: 'all',
    }),
    { page: 1, limit: 20 },
  )
})

test('membership list mapping allowlists API fields and pagination', () => {
  const result = mapMembershipsListResponse({
    success: true,
    data: {
      memberships: [{
        membership,
        member,
        plan,
        paymentSummary,
        ownerSecret: 'must-not-be-mapped',
      }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        internal: 'must-not-be-mapped',
      },
    },
  })

  assert.deepEqual(result, {
    memberships: [{
      membership: {
        id: membership.id,
        status: membership.status,
        startDate: membership.startDate,
        endDate: membership.endDate,
        createdAt: membership.createdAt,
        updatedAt: membership.updatedAt,
      },
      member: {
        id: member.id,
        name: member.name,
        email: member.email,
        phone: null,
        profileImage: null,
      },
      plan: {
        id: plan.id,
        name: plan.name,
        duration: plan.duration,
        price: plan.price,
        isActive: true,
      },
      paymentSummary: {
        amount: 999,
        currency: 'INR',
        status: 'completed',
        createdAt: paymentSummary.createdAt,
      },
    }],
    pagination: {
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    },
  })
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('membership details map only returned membership, payment and invoice fields', () => {
  const result = mapMembershipDetailsResponse({
    success: true,
    data: {
      membership,
      member,
      plan,
      paymentHistory: [{
        amount: 999,
        currency: 'INR',
        status: 'completed',
        createdAt: paymentSummary.createdAt,
        razorpayOrderId: 'must-not-be-mapped',
      }],
      invoiceHistory: [{
        invoiceNumber: 'INV-001',
        amount: 999,
        tax: 0,
        total: 999,
        issuedAt: paymentSummary.createdAt,
        payment: 'must-not-be-mapped',
      }],
    },
  })

  assert.equal(result.membership.status, 'pending')
  assert.equal(result.paymentHistory[0].status, 'completed')
  assert.equal(result.invoiceHistory[0].invoiceNumber, 'INV-001')
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('builds the detail endpoint path without treating IDs as path fragments', () => {
  assert.equal(
    buildMembershipDetailsPath('membership/id'),
    '/memberships/membership%2Fid',
  )
})

test('maps expected authorization, not-found and unsupported responses clearly', () => {
  assert.match(getMembershipErrorMessage({ statusCode: 401 }), /session has expired/i)
  assert.match(getMembershipErrorMessage({ statusCode: 403 }), /permission/i)
  assert.match(
    getMembershipErrorMessage({ statusCode: 404 }, 'detail'),
    /not found/i,
  )
  assert.equal(
    getMembershipErrorMessage({
      statusCode: 501,
      message: 'Membership updates are unavailable.',
    }),
    'Membership updates are unavailable.',
  )
})

test('membership management route is included in the owner route group', () => {
  assert.equal(ROUTES.ownerMemberships, '/owner/memberships')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerMemberships), true)
})
