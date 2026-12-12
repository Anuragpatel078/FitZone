import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ATTENDANCE_API_PATH,
  buildAttendanceCheckInPayload,
  buildAttendanceCheckOutPath,
  buildAttendanceDetailsPath,
  buildAttendanceListParams,
  buildAttendanceSummaryParams,
  getAttendanceErrorMessage,
  mapAttendanceGymsResponse,
  mapAttendanceListResponse,
  mapAttendanceResponse,
  mapAttendanceSummaryResponse,
} from './attendanceApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const attendanceRecord = {
  id: '507f1f77bcf86cd799439011',
  member: {
    id: '507f1f77bcf86cd799439012',
    name: 'Alex Member',
    email: 'alex@example.com',
    phone: null,
    password: 'must-not-be-mapped',
  },
  gymId: '507f1f77bcf86cd799439013',
  checkIn: '2026-04-05T08:30:00.000Z',
  checkOut: null,
  attendanceDate: '2026-04-05T00:00:00.000Z',
  method: 'manual',
  createdAt: '2026-04-05T08:30:00.000Z',
  updatedAt: '2026-04-05T08:30:00.000Z',
  owner: 'must-not-be-mapped',
  internalNote: 'must-not-be-mapped',
}

test('builds supported attendance list and summary query parameters', () => {
  assert.equal(ATTENDANCE_API_PATH, '/attendance')
  assert.deepEqual(
    buildAttendanceListParams({
      page: 2,
      limit: 20,
      search: '  Alex ',
      startDate: '2026-04-01',
      endDate: '2026-04-05',
      gymId: 'must-not-be-sent',
      ownerId: 'must-not-be-sent',
    }),
    {
      page: 2,
      limit: 20,
      search: 'Alex',
      startDate: '2026-04-01',
      endDate: '2026-04-05',
    },
  )
  assert.deepEqual(
    buildAttendanceListParams({ page: 1, limit: 20, search: '  ' }),
    { page: 1, limit: 20 },
  )
  assert.throws(
    () => buildAttendanceListParams({ startDate: '2026-04-01' }),
    /both a start date and an end date/,
  )
  assert.deepEqual(
    buildAttendanceSummaryParams({ date: '2026-04-05' }),
    { date: '2026-04-05' },
  )
  assert.deepEqual(
    buildAttendanceSummaryParams({
      startDate: '2026-04-01',
      endDate: '2026-04-05',
    }),
    { startDate: '2026-04-01', endDate: '2026-04-05' },
  )
  assert.throws(
    () => buildAttendanceSummaryParams({ startDate: '2026-04-01' }),
    /complete date range/,
  )
})

test('maps attendance list and detail responses without exposing extra fields', () => {
  const result = mapAttendanceListResponse({
    success: true,
    data: {
      attendance: [attendanceRecord],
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
    attendance: [{
      id: attendanceRecord.id,
      member: {
        id: attendanceRecord.member.id,
        name: attendanceRecord.member.name,
        email: attendanceRecord.member.email,
        phone: null,
      },
      gymId: attendanceRecord.gymId,
      checkIn: attendanceRecord.checkIn,
      checkOut: null,
      attendanceDate: attendanceRecord.attendanceDate,
      method: 'manual',
      createdAt: attendanceRecord.createdAt,
      updatedAt: attendanceRecord.updatedAt,
    }],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  })
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)

  const detail = mapAttendanceResponse({
    success: true,
    data: { attendance: attendanceRecord },
  })
  assert.equal(detail.attendance.id, attendanceRecord.id)
  assert.throws(
    () => mapAttendanceResponse({
      success: true,
      data: { attendance: { ...attendanceRecord, gymId: 'invalid' } },
    }),
    /Invalid attendance response/,
  )
})

test('maps owner gym choices and attendance summary response', () => {
  assert.deepEqual(
    mapAttendanceGymsResponse({
      success: true,
      data: {
        gyms: [{
          id: '507f1f77bcf86cd799439013',
          name: 'FitZone Central',
          owner: 'must-not-be-mapped',
        }],
      },
    }),
    {
      gyms: [{
        id: '507f1f77bcf86cd799439013',
        name: 'FitZone Central',
      }],
    },
  )

  assert.deepEqual(
    mapAttendanceSummaryResponse({
      success: true,
      data: {
        startDate: '2026-04-05',
        endDate: '2026-04-05',
        total: 4,
        checkedOut: 3,
        currentlyCheckedIn: 1,
        daily: [{
          date: '2026-04-05',
          total: 4,
          checkedOut: 3,
          currentlyCheckedIn: 1,
        }],
      },
    }).daily[0],
    {
      date: '2026-04-05',
      total: 4,
      checkedOut: 3,
      currentlyCheckedIn: 1,
    },
  )
})

test('check-in payload contains only validated member and optional gym IDs', () => {
  assert.deepEqual(
    buildAttendanceCheckInPayload({
      memberId: '507f1f77bcf86cd799439012',
      gymId: '507f1f77bcf86cd799439013',
      checkIn: 'client-controlled',
      method: 'qr',
      ownerId: 'client-controlled',
    }),
    {
      memberId: '507f1f77bcf86cd799439012',
      gymId: '507f1f77bcf86cd799439013',
    },
  )
  assert.deepEqual(
    buildAttendanceCheckInPayload({
      memberId: '507f1f77bcf86cd799439012',
    }),
    { memberId: '507f1f77bcf86cd799439012' },
  )
  assert.throws(
    () => buildAttendanceCheckInPayload({ memberId: 'invalid' }),
    /valid member/,
  )
  assert.equal(
    buildAttendanceDetailsPath('attendance/id'),
    '/attendance/attendance%2Fid',
  )
  assert.equal(
    buildAttendanceCheckOutPath('507f1f77bcf86cd799439011'),
    '/attendance/507f1f77bcf86cd799439011/check-out',
  )
})

test('maps authorization, conflict, unavailable, and network error messages', () => {
  assert.match(
    getAttendanceErrorMessage({ statusCode: 401 }),
    /session has expired/i,
  )
  assert.match(
    getAttendanceErrorMessage({ statusCode: 403 }),
    /permission/i,
  )
  assert.equal(
    getAttendanceErrorMessage({
      statusCode: 409,
      message: 'Already checked in.',
    }),
    'Already checked in.',
  )
  assert.match(
    getAttendanceErrorMessage({ statusCode: 503 }),
    /temporarily unavailable/i,
  )
  assert.match(
    getAttendanceErrorMessage({ message: 'Network error.' }),
    /Network error/,
  )
})

test('attendance management route is grouped under owner routes', () => {
  assert.equal(ROUTES.ownerAttendance, '/owner/attendance')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerAttendance), true)
})
