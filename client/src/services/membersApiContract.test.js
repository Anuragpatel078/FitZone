import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMembersListParams,
  getMemberProfileErrorMessage,
  mapMemberDetailsResponse,
  mapMemberUpdateResponse,
  mapMembersListResponse,
} from './membersApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const member = {
  id: 'member-id',
  name: 'Test Member',
  email: 'member@example.test',
  phone: null,
  profileImage: null,
  isActive: true,
  emailVerified: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  password: 'must-not-be-mapped',
}

const membership = {
  id: 'membership-id',
  status: 'active',
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-02-01T00:00:00.000Z',
  plan: {
    id: 'plan-id',
    name: 'Monthly',
    duration: 30,
    price: 999,
    isActive: true,
  },
}

test('builds only backend-supported member list query parameters', () => {
  assert.deepEqual(
    buildMembersListParams({
      page: 2,
      limit: 20,
      search: '  test member ',
      membershipStatus: 'active',
      accountStatus: 'inactive',
    }),
    {
      page: 2,
      limit: 20,
      search: 'test member',
      membershipStatus: 'active',
      accountStatus: 'inactive',
    },
  )

  assert.deepEqual(
    buildMembersListParams({
      page: 1,
      limit: 20,
      search: '   ',
      membershipStatus: 'all',
      accountStatus: 'all',
    }),
    { page: 1, limit: 20 },
  )
})

test('maps member list data and pagination without retaining unexpected fields', () => {
  const result = mapMembersListResponse({
    success: true,
    data: {
      members: [{ member, membership }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    },
  })

  assert.deepEqual(result, {
    members: [{
      id: 'member-id',
      name: 'Test Member',
      email: 'member@example.test',
      phone: null,
      profileImage: null,
      isActive: true,
      emailVerified: false,
      createdAt: member.createdAt,
      updatedAt: member.updatedAt,
      membership,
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

test('maps member detail histories and update response to allowlisted fields', () => {
  const details = mapMemberDetailsResponse({
    success: true,
    data: {
      member,
      memberships: [{ ...membership, createdAt: '2026-01-01T00:00:00.000Z' }],
      paymentHistory: [{
        id: 'payment-id',
        date: '2026-01-01T00:00:00.000Z',
        planName: 'Monthly',
        amount: 999,
        currency: 'INR',
        status: 'completed',
        razorpayPaymentId: 'must-not-be-mapped',
      }],
      attendanceHistory: [{
        id: 'attendance-id',
        checkIn: '2026-01-02T08:00:00.000Z',
        checkOut: null,
        attendanceDate: '2026-01-02T00:00:00.000Z',
        method: 'manual',
        secret: 'must-not-be-mapped',
      }],
    },
  })

  assert.equal(details.member.name, 'Test Member')
  assert.equal(details.memberships[0].plan.name, 'Monthly')
  assert.equal(details.paymentHistory[0].amount, 999)
  assert.equal(details.attendanceHistory[0].method, 'manual')
  assert.equal(JSON.stringify(details).includes('must-not-be-mapped'), false)

  const updatedMember = mapMemberUpdateResponse({
    success: true,
    data: { member: { ...member, name: 'Updated Member' } },
  })

  assert.equal(updatedMember.name, 'Updated Member')
  assert.equal(JSON.stringify(updatedMember).includes('must-not-be-mapped'), false)
})

test('preserves the backend conflict message for multi-gym profile updates', () => {
  assert.equal(
    getMemberProfileErrorMessage({
      statusCode: 409,
      message: 'Profile updates are blocked for members in multiple gyms.',
    }),
    'Profile updates are blocked for members in multiple gyms.',
  )
})

test('members route remains owner-only under the existing role policy', () => {
  assert.equal(ROUTES.ownerMembers, '/owner/members')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerMembers), true)
})
