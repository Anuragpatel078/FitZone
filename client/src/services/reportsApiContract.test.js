import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildReportsParams,
  getReportsErrorMessage,
  mapReportsResponse,
  REPORTS_API_PATH,
} from './reportsApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const reportsResponse = {
  success: true,
  data: {
    period: {
      startDate: '2026-04-01',
      endDate: '2026-04-02',
      timeZone: 'UTC',
      endInclusive: true,
    },
    revenue: {
      dateBasis: 'payment.updatedAt',
      paymentCount: 2,
      currencies: [{
        currency: 'INR',
        amount: 1250,
        paymentCount: 2,
        daily: [
          { date: '2026-04-01', amount: 1000, paymentCount: 1 },
          { date: '2026-04-02', amount: 250, paymentCount: 1 },
        ],
      }],
    },
    memberships: {
      activationDateBasis: 'membership.updatedAt',
      activated: 1,
      currentActive: 8,
      expired: 3,
      daily: [
        { date: '2026-04-01', activated: 1 },
        { date: '2026-04-02', activated: 0 },
      ],
    },
    attendance: {
      visits: 3,
      checkedOut: 2,
      daily: [
        {
          date: '2026-04-01',
          visits: 2,
          checkedOut: 1,
          withoutCheckout: 1,
        },
        {
          date: '2026-04-02',
          visits: 1,
          checkedOut: 1,
          withoutCheckout: 0,
        },
      ],
    },
  },
}

test('builds a bounded UTC reports query with no client-supplied tenant filters', () => {
  assert.equal(REPORTS_API_PATH, '/reports')
  assert.deepEqual(
    buildReportsParams({
      startDate: '2026-04-01',
      endDate: '2026-04-30',
      ownerId: 'untrusted',
      gymId: 'untrusted',
    }),
    { startDate: '2026-04-01', endDate: '2026-04-30' },
  )
  assert.throws(
    () => buildReportsParams({
      startDate: '2026-02-30',
      endDate: '2026-03-01',
    }),
    /valid UTC start date/,
  )
  assert.throws(
    () => buildReportsParams({
      startDate: '2026-04-02',
      endDate: '2026-04-01',
    }),
    /on or before/,
  )
  assert.throws(
    () => buildReportsParams({
      startDate: '2025-01-01',
      endDate: '2026-01-02',
    }),
    /366 days/,
  )
})

test('maps validated completed-revenue, membership, and attendance report data', () => {
  assert.deepEqual(mapReportsResponse(reportsResponse), {
    period: {
      startDate: '2026-04-01',
      endDate: '2026-04-02',
      timeZone: 'UTC',
      endInclusive: true,
    },
    revenue: {
      dateBasis: 'payment.updatedAt',
      paymentCount: 2,
      currencies: [{
        currency: 'INR',
        amount: 1250,
        paymentCount: 2,
        daily: [
          { date: '2026-04-01', amount: 1000, paymentCount: 1 },
          { date: '2026-04-02', amount: 250, paymentCount: 1 },
        ],
      }],
    },
    memberships: {
      activationDateBasis: 'membership.updatedAt',
      activated: 1,
      currentActive: 8,
      expired: 3,
      daily: [
        { date: '2026-04-01', activated: 1 },
        { date: '2026-04-02', activated: 0 },
      ],
    },
    attendance: {
      visits: 3,
      checkedOut: 2,
      daily: [
        {
          date: '2026-04-01',
          visits: 2,
          checkedOut: 1,
          withoutCheckout: 1,
        },
        {
          date: '2026-04-02',
          visits: 1,
          checkedOut: 1,
          withoutCheckout: 0,
        },
      ],
    },
  })

  const invalid = structuredClone(reportsResponse)
  invalid.data.revenue.currencies[0].daily[0].amount = -500
  assert.throws(() => mapReportsResponse(invalid), /Invalid reports revenue/)
})

test('rejects inconsistent report totals and attendance summaries', () => {
  const wrongRevenueCount = structuredClone(reportsResponse)
  wrongRevenueCount.data.revenue.paymentCount = 3
  assert.throws(
    () => mapReportsResponse(wrongRevenueCount),
    /Invalid reports response/,
  )

  const wrongAttendance = structuredClone(reportsResponse)
  wrongAttendance.data.attendance.daily[0].withoutCheckout = 2
  assert.throws(
    () => mapReportsResponse(wrongAttendance),
    /Invalid reports attendance/,
  )
})

test('maps authorization and service errors to owner-facing guidance', () => {
  assert.match(
    getReportsErrorMessage({ statusCode: 401 }),
    /session has expired/i,
  )
  assert.match(
    getReportsErrorMessage({ statusCode: 403 }),
    /permission/i,
  )
  assert.match(
    getReportsErrorMessage({ statusCode: 503 }),
    /temporarily unavailable/i,
  )
  assert.equal(
    getReportsErrorMessage({ message: 'Network error.' }),
    'Network error.',
  )
})

test('reports route is included in owner route configuration', () => {
  assert.equal(ROUTES.ownerReports, '/owner/reports')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerReports), true)
})
