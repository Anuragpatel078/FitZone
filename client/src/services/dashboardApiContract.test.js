import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDashboardParams,
  DASHBOARD_OVERVIEW_API_PATH,
  getDashboardErrorMessage,
  mapDashboardOverviewResponse,
} from './dashboardApiContract.js'
import { createDashboardService } from './dashboard.service.js'

const gymId = '507f1f77bcf86cd799439011'
const memberId = '507f191e810c19729de860ea'
const paymentId = '507f1f77bcf86cd799439012'
const attendanceId = '507f1f77bcf86cd799439013'

const dashboardResponse = {
  success: true,
  data: {
    gyms: [{ id: gymId, name: 'North Gym' }],
    scope: { gymId: null, name: 'All gyms' },
    period: {
      startDate: '2026-04-01',
      endDate: '2026-04-05',
      timeZone: 'UTC',
      endInclusive: true,
      revenueDateBasis: 'payment.updatedAt',
    },
    summary: {
      totalMembers: 8,
      activeMemberships: 5,
      expiringMemberships: 2,
      completedRevenue: [
        { currency: 'INR', amount: 1250.5, paymentCount: 2 },
        { currency: 'USD', amount: 10, paymentCount: 1 },
      ],
      attendanceToday: {
        date: '2026-04-05',
        total: 3,
        checkedOut: 2,
        currentlyCheckedIn: 1,
      },
    },
    recentMembers: [{
      id: memberId,
      name: 'Member One',
      email: 'member@example.test',
      membershipStatus: 'active',
      startDate: '2026-04-01T00:00:00.000Z',
      endDate: '2026-04-17T00:00:00.000Z',
      planName: 'Annual',
      createdAt: '2026-04-01T00:00:00.000Z',
      gymName: 'North Gym',
    }],
    recentPayments: [{
      id: paymentId,
      amount: 1250.5,
      currency: 'INR',
      status: 'completed',
      memberName: 'Member One',
      planName: 'Annual',
      createdAt: '2026-04-04T08:00:00.000Z',
      updatedAt: '2026-04-04T09:00:00.000Z',
      gymName: 'North Gym',
    }],
    recentAttendance: [{
      id: attendanceId,
      memberName: 'Member One',
      checkIn: '2026-04-05T08:00:00.000Z',
      checkOut: null,
      method: 'manual',
      gymName: 'North Gym',
    }],
    recentActivity: [{
      id: `payment-${paymentId}`,
      type: 'payment',
      title: 'Payment completed',
      detail: 'Member One · 1250.5 INR',
      status: 'completed',
      occurredAt: '2026-04-04T09:00:00.000Z',
    }],
  },
}

test('builds a bounded dashboard query without accepting client tenant data', () => {
  assert.equal(DASHBOARD_OVERVIEW_API_PATH, '/dashboard/overview')
  assert.deepEqual(
    buildDashboardParams({
      gymId,
      startDate: '2026-04-01',
      endDate: '2026-04-05',
      ownerId: 'untrusted',
    }),
    {
      gymId,
      startDate: '2026-04-01',
      endDate: '2026-04-05',
    },
  )
  assert.throws(
    () => buildDashboardParams({
      startDate: '2026-02-30',
      endDate: '2026-03-01',
    }),
    /date range is invalid/,
  )
  assert.throws(
    () => buildDashboardParams({
      startDate: '2026-04-06',
      endDate: '2026-04-05',
    }),
    /date range is invalid/,
  )
  assert.throws(
    () => buildDashboardParams({
      startDate: '2025-01-01',
      endDate: '2026-01-02',
    }),
    /366 days/,
  )
  assert.throws(
    () => buildDashboardParams({
      gymId: 'untrusted',
      startDate: '2026-04-01',
      endDate: '2026-04-05',
    }),
    /valid gym/,
  )
})

test('maps validated API response fields to dashboard metrics and records', () => {
  const mapped = mapDashboardOverviewResponse(dashboardResponse)

  assert.deepEqual(mapped.summary.completedRevenue, [
    { currency: 'INR', amount: 1250.5, paymentCount: 2 },
    { currency: 'USD', amount: 10, paymentCount: 1 },
  ])
  assert.deepEqual(mapped.summary.attendanceToday, {
    date: '2026-04-05',
    total: 3,
    checkedOut: 2,
    currentlyCheckedIn: 1,
  })
  assert.equal(mapped.recentMembers[0].name, 'Member One')
  assert.equal(mapped.recentPayments[0].amount, 1250.5)
  assert.equal(mapped.recentAttendance[0].checkOut, null)
  assert.equal(mapped.recentActivity[0].type, 'payment')
})

test('maps empty API data without inventing metrics or records', () => {
  const empty = structuredClone(dashboardResponse)
  empty.data.gyms = []
  empty.data.scope = { gymId: null, name: 'All gyms' }
  empty.data.summary = {
    totalMembers: 0,
    activeMemberships: 0,
    expiringMemberships: 0,
    completedRevenue: [],
    attendanceToday: {
      date: '2026-04-05',
      total: 0,
      checkedOut: 0,
      currentlyCheckedIn: 0,
    },
  }
  empty.data.recentMembers = []
  empty.data.recentPayments = []
  empty.data.recentAttendance = []
  empty.data.recentActivity = []

  const mapped = mapDashboardOverviewResponse(empty)

  assert.equal(mapped.summary.totalMembers, 0)
  assert.deepEqual(mapped.summary.completedRevenue, [])
  assert.deepEqual(mapped.recentMembers, [])
  assert.deepEqual(mapped.recentPayments, [])
  assert.deepEqual(mapped.recentAttendance, [])
  assert.deepEqual(mapped.recentActivity, [])
})

test('rejects malformed or internally inconsistent dashboard data', () => {
  const invalidCurrency = structuredClone(dashboardResponse)
  invalidCurrency.data.summary.completedRevenue[0].currency = 'INR'
  invalidCurrency.data.summary.completedRevenue[1].currency = 'INR'
  assert.throws(
    () => mapDashboardOverviewResponse(invalidCurrency),
    /Invalid dashboard revenue response/,
  )

  const invalidAttendance = structuredClone(dashboardResponse)
  invalidAttendance.data.summary.attendanceToday.checkedOut = 4
  assert.throws(
    () => mapDashboardOverviewResponse(invalidAttendance),
    /Invalid dashboard attendance summary/,
  )
})

test('dashboard service sends the authenticated API request and awaits its result', async () => {
  let request
  let resolveResponse
  const pendingResponse = new Promise((resolve) => {
    resolveResponse = resolve
  })
  const service = createDashboardService({
    client: {
      get: (...args) => {
        request = args
        return pendingResponse
      },
    },
  })
  const controller = new AbortController()
  let completed = false
  const resultPromise = service.getOverview({
    gymId,
    startDate: '2026-04-01',
    endDate: '2026-04-05',
  }, { signal: controller.signal }).then((result) => {
    completed = true
    return result
  })

  await Promise.resolve()
  assert.equal(completed, false)
  assert.equal(request[0], DASHBOARD_OVERVIEW_API_PATH)
  assert.deepEqual(request[1].params, {
    gymId,
    startDate: '2026-04-01',
    endDate: '2026-04-05',
  })
  assert.equal(request[1].signal, controller.signal)

  resolveResponse(dashboardResponse)
  const result = await resultPromise
  assert.equal(result.summary.totalMembers, 8)
  assert.equal(completed, true)
})

test('dashboard service propagates API errors and maps owner-facing guidance', async () => {
  const apiError = Object.assign(new Error('Request denied'), {
    statusCode: 403,
  })
  const service = createDashboardService({
    client: {
      get: async () => { throw apiError },
    },
  })

  await assert.rejects(
    service.getOverview({
      startDate: '2026-04-01',
      endDate: '2026-04-05',
    }),
    apiError,
  )
  assert.match(getDashboardErrorMessage(apiError), /permission/)
  assert.match(
    getDashboardErrorMessage({ statusCode: 503 }),
    /temporarily unavailable/,
  )
  assert.match(
    getDashboardErrorMessage({ statusCode: 400, message: 'Invalid date' }),
    /Invalid date/,
  )
})

test('owner notifications unwrap once and validate rows, counts and pagination', async () => {
  const data = {
    notifications: [{
      id: memberId, title: 'Payment received', message: 'Confirmed',
      isRead: false, type: 'payment', createdAt: '2026-04-02T00:00:00.000Z',
    }],
    unreadCount: 1,
    pagination: { total: 1, page: 1, limit: 5, totalPages: 1 },
  }
  const fetch = (payload) => createDashboardService({
    client: { get: async () => ({ success: true, data: payload }) },
  }).getNotifications({ page: 1, limit: 5 })
  assert.deepEqual(await fetch(data), data)
  for (const invalid of [{ data }, { ...data, unreadCount: -1 },
    { ...data, notifications: [{}] }, { ...data, pagination: null }]) {
    await assert.rejects(fetch(invalid), /Invalid/)
  }
})

test('rendered owner dashboard handles a real mapped notification page and empty or failed loads', async () => {
  const { createServer } = await import('vite')
  const { fileURLToPath } = await import('node:url')
  const { createElement: h } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { MemoryRouter } = await import('react-router-dom')
  const server = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    envDir: false,
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { OwnerDashboardView } = await server.ssrLoadModule('/src/pages/owner/OwnerDashboardPage.jsx')
    const render = (notificationResult, props = {}) => renderToStaticMarkup(h(MemoryRouter, {}, h(
      OwnerDashboardView, {
        overview: mapDashboardOverviewResponse(dashboardResponse),
        loadStatus: 'success', filters: dashboardResponse.data.period,
        gyms: [], notificationResult, mutation: {}, updateFilter() {}, ...props,
      },
    )))
    const rows = [{
      id: paymentId, isRead: false, type: 'payment', title: 'Payment received',
      message: 'Verified payment', createdAt: '2026-04-02T01:00:00Z',
    }]
    const service = createDashboardService({ client: { get: async () => ({
      success: true, data: {
        notifications: rows, unreadCount: rows.length,
        pagination: { page: 1, total: rows.length, limit: 5, totalPages: rows.length },
      },
    }) } })
    const load = async () => render({ status: 'success', data: await service.getNotifications() })
    assert.match(await load(), /Payment received/)
    rows.pop()
    assert.match(await load(), /You have no notifications/)
    assert.match(render({ status: 'loading' }), /Loading notifications/)
    assert.match(render({ status: 'error' }), /Notifications could not be loaded/)
    const unavailable = { loadStatus: 'error', overview: null, loadError: new Error('Unavailable') }
    assert.match(render({ status: 'loading' }, unavailable), /Try again/)
    assert.doesNotMatch(render({ status: 'loading' }, {
      ...unavailable, dateRangeError: 'Invalid range',
    }), /Try again/)
  } finally {
    await server.close()
  }
})
