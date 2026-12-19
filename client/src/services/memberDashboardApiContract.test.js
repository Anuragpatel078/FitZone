import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMemberAttendanceParams,
  buildMemberPaginationParams,
  getMemberDashboardErrorMessage,
  mapMemberAttendanceResponse,
  mapMemberNotificationsResponse,
  mapMemberOverviewResponse,
  mapMemberPaymentsResponse,
  MEMBER_ATTENDANCE_API_PATH,
  MEMBER_NOTIFICATIONS_API_PATH,
  MEMBER_OVERVIEW_API_PATH,
  MEMBER_PAYMENTS_API_PATH,
} from './memberDashboardApiContract.js'
import { createMemberDashboardService } from './memberDashboard.service.js'

const memberId = '507f1f77bcf86cd799439011'
const membershipId = '507f1f77bcf86cd799439012'
const paymentId = '507f1f77bcf86cd799439013'
const attendanceId = '507f1f77bcf86cd799439014'
const notificationId = '507f1f77bcf86cd799439015'
const gymId = '507f1f77bcf86cd799439016'
const planId = '507f1f77bcf86cd799439017'

const envelope = (data) => ({ success: true, data })

const overviewResponse = envelope({
  profile: {
    id: memberId,
    name: 'Jordan Member',
    email: 'jordan@example.test',
    phone: null,
    profileImage: null,
    password: 'must-not-be-mapped',
    role: 'owner',
  },
  membership: {
    current: {
      id: membershipId,
      status: 'active',
      startDate: '2026-03-01T00:00:00.000Z',
      endDate: '2026-06-01T00:00:00.000Z',
      expiresInDays: 42,
      plan: { id: planId, name: 'Quarterly', durationDays: 92, price: 9999 },
      createdAt: '2026-03-01T00:00:00.000Z',
      paymentSignature: 'must-not-be-mapped',
    },
    previous: [{
      id: '507f1f77bcf86cd799439018',
      status: 'expired',
      startDate: '2025-11-01T00:00:00.000Z',
      endDate: '2026-02-01T00:00:00.000Z',
      expiresInDays: null,
      plan: null,
      createdAt: '2025-11-01T00:00:00.000Z',
    }],
  },
  notifications: {
    unreadCount: 1,
    recent: [{
      id: notificationId,
      title: 'Membership update',
      message: 'Your membership information changed.',
      type: 'membership',
      isRead: false,
      createdAt: '2026-04-20T08:30:00.000Z',
      privateData: 'must-not-be-mapped',
    }],
  },
  owner: 'must-not-be-mapped',
})

const paymentsResponse = envelope({
  payments: [{
    id: paymentId,
    membershipId,
    amount: 1250,
    currency: 'INR',
    status: 'completed',
    createdAt: '2026-04-20T08:00:00.000Z',
    updatedAt: '2026-04-20T08:05:00.000Z',
    invoice: {
      invoiceNumber: 'FZ-INV-11',
      amount: 1250,
      tax: 0,
      total: 1250,
      issuedAt: '2026-04-20T08:05:00.000Z',
      providerSecret: 'must-not-be-mapped',
    },
    signature: 'must-not-be-mapped',
  }],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
})

const attendanceResponse = envelope({
  attendance: [{
    id: attendanceId,
    gymId,
    gymName: 'Central Gym',
    checkIn: '2026-04-20T08:00:00.000Z',
    checkOut: null,
    attendanceDate: '2026-04-20T00:00:00.000Z',
    method: 'QR',
    createdAt: '2026-04-20T08:00:00.000Z',
    privateNote: 'must-not-be-mapped',
  }],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  dateRange: {
    startDate: '2026-04-01',
    endDate: '2026-04-30',
    timeZone: 'UTC',
    endInclusive: true,
  },
})

const notificationsResponse = envelope({
  notifications: [{
    id: notificationId,
    title: 'Membership update',
    message: 'Your membership information changed.',
    type: 'membership',
    isRead: false,
    createdAt: '2026-04-20T08:30:00.000Z',
    owner: 'must-not-be-mapped',
  }],
  unreadCount: 1,
  pagination: { page: 1, limit: 5, total: 1, totalPages: 1 },
})

test('exposes only the authenticated member dashboard API paths', () => {
  assert.equal(MEMBER_OVERVIEW_API_PATH, '/member/overview')
  assert.equal(MEMBER_PAYMENTS_API_PATH, '/member/payments')
  assert.equal(MEMBER_ATTENDANCE_API_PATH, '/member/attendance')
  assert.equal(MEMBER_NOTIFICATIONS_API_PATH, '/member/notifications')
})

test('builds bounded pagination and inclusive UTC attendance filters', () => {
  assert.deepEqual(buildMemberPaginationParams({ page: 2, limit: 10, userId: memberId }), {
    page: 2,
    limit: 10,
  })
  assert.deepEqual(buildMemberAttendanceParams({
    page: 1,
    limit: 10,
    startDate: '2026-04-01',
    endDate: '2026-04-30',
    memberId,
  }), {
    page: 1,
    limit: 10,
    startDate: '2026-04-01',
    endDate: '2026-04-30',
  })
  assert.deepEqual(buildMemberAttendanceParams(), { page: 1, limit: 20 })
  assert.throws(
    () => buildMemberPaginationParams({ page: 0, limit: 10 }),
    /valid page and page size/,
  )
  assert.throws(
    () => buildMemberAttendanceParams({ startDate: '2026-04-01' }),
    /both an attendance start date and end date/,
  )
  assert.throws(
    () => buildMemberAttendanceParams({
      startDate: '2026-04-02',
      endDate: '2026-04-01',
    }),
    /on or before its end date/,
  )
  assert.throws(
    () => buildMemberAttendanceParams({
      startDate: '2024-12-31',
      endDate: '2026-01-01',
    }),
    /366 days or fewer/,
  )
})

test('maps overview and safe member data without returning unrelated fields', () => {
  const result = mapMemberOverviewResponse(overviewResponse)

  assert.deepEqual(result.profile, {
    id: memberId,
    name: 'Jordan Member',
    email: 'jordan@example.test',
    phone: null,
    profileImage: null,
  })
  assert.equal(result.membership.current.plan.name, 'Quarterly')
  assert.equal(result.membership.current.expiresInDays, 42)
  assert.equal(result.membership.previous[0].status, 'expired')
  assert.equal(result.notifications.unreadCount, 1)
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('maps member payments, invoices, attendance and notifications to allowlisted fields', () => {
  const paymentResult = mapMemberPaymentsResponse(paymentsResponse)
  const attendanceResult = mapMemberAttendanceResponse(attendanceResponse)
  const notificationResult = mapMemberNotificationsResponse(notificationsResponse)

  assert.equal(paymentResult.payments[0].invoice.invoiceNumber, 'FZ-INV-11')
  assert.equal(paymentResult.payments[0].currency, 'INR')
  assert.deepEqual(attendanceResult.dateRange, {
    startDate: '2026-04-01',
    endDate: '2026-04-30',
    timeZone: 'UTC',
    endInclusive: true,
  })
  assert.equal(attendanceResult.attendance[0].gymName, 'Central Gym')
  assert.equal(notificationResult.notifications[0].isRead, false)
  assert.equal(JSON.stringify({
    paymentResult,
    attendanceResult,
    notificationResult,
  }).includes('must-not-be-mapped'), false)
})

test('maps legitimate empty dashboard histories without adding sample records', () => {
  const emptyPagination = { page: 1, limit: 10, total: 0, totalPages: 0 }

  assert.deepEqual(mapMemberPaymentsResponse(envelope({
    payments: [],
    pagination: emptyPagination,
  })), {
    payments: [],
    pagination: emptyPagination,
  })
  assert.deepEqual(mapMemberAttendanceResponse(envelope({
    attendance: [],
    pagination: emptyPagination,
  })), {
    attendance: [],
    pagination: emptyPagination,
    dateRange: null,
  })
  assert.deepEqual(mapMemberNotificationsResponse(envelope({
    notifications: [],
    unreadCount: 0,
    pagination: { ...emptyPagination, limit: 5 },
  })), {
    notifications: [],
    unreadCount: 0,
    pagination: { ...emptyPagination, limit: 5 },
  })
  assert.deepEqual(mapMemberOverviewResponse(envelope({
    ...overviewResponse.data,
    membership: { current: null, previous: [] },
    notifications: { unreadCount: 0, recent: [] },
  })).membership, {
    current: null,
    previous: [],
  })
})

test('rejects malformed, unauthorized-shaped, and unsafe response data', () => {
  assert.throws(
    () => mapMemberOverviewResponse({
      success: true,
      data: { ...overviewResponse.data, profile: { ...overviewResponse.data.profile, id: 'invalid' } },
    }),
    /Invalid member profile response/,
  )
  assert.throws(
    () => mapMemberPaymentsResponse({
      success: true,
      data: {
        ...paymentsResponse.data,
        payments: [{
          ...paymentsResponse.data.payments[0],
          currency: 'US',
        }],
      },
    }),
    /Invalid member payment response/,
  )
  assert.throws(
    () => mapMemberAttendanceResponse({
      success: true,
      data: {
        ...attendanceResponse.data,
        dateRange: {
          ...attendanceResponse.data.dateRange,
          timeZone: 'local',
        },
      },
    }),
    /Invalid member attendance date range response/,
  )
  assert.equal(
    getMemberDashboardErrorMessage({ statusCode: 503 }, 'payments'),
    'Member dashboard data is temporarily unavailable. Try again shortly.',
  )
})

test('service requests never add a client-selected member ID and forward abort signals', async () => {
  const requests = []
  const client = {
    async get(path, options) {
      requests.push({ path, options })
      if (path === MEMBER_OVERVIEW_API_PATH) return overviewResponse
      if (path === MEMBER_PAYMENTS_API_PATH) return paymentsResponse
      if (path === MEMBER_ATTENDANCE_API_PATH) return attendanceResponse
      return notificationsResponse
    },
  }
  const service = createMemberDashboardService({ client })
  const controller = new AbortController()

  await Promise.all([
    service.getOverview({ signal: controller.signal }),
    service.getPayments({ page: 1, limit: 10, userId: memberId }, { signal: controller.signal }),
    service.getAttendance({
      page: 1,
      limit: 10,
      startDate: '2026-04-01',
      endDate: '2026-04-30',
      userId: memberId,
    }, { signal: controller.signal }),
    service.getNotifications({ page: 1, limit: 5, memberId }, { signal: controller.signal }),
  ])

  assert.equal(requests.length, 4)
  assert.deepEqual(requests.map(({ path }) => path), [
    MEMBER_OVERVIEW_API_PATH,
    MEMBER_PAYMENTS_API_PATH,
    MEMBER_ATTENDANCE_API_PATH,
    MEMBER_NOTIFICATIONS_API_PATH,
  ])
  for (const { options } of requests) {
    assert.equal(options.signal, controller.signal)
    assert.equal(JSON.stringify(options).includes(memberId), false)
  }
  assert.deepEqual(requests[1].options.params, { page: 1, limit: 10 })
  assert.deepEqual(requests[2].options.params, {
    page: 1,
    limit: 10,
    startDate: '2026-04-01',
    endDate: '2026-04-30',
  })
})

test('service surfaces API failures instead of substituting dashboard data', async () => {
  const unavailable = new Error('member dashboard request failed')
  const service = createMemberDashboardService({
    client: {
      async get() {
        throw unavailable
      },
    },
  })

  await assert.rejects(service.getOverview(), unavailable)
})
