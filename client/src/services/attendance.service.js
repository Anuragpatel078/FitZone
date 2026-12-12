import apiClient from './apiClient'
import { withCsrf } from './csrf.service'
import {
  ATTENDANCE_API_PATH,
  buildAttendanceCheckInPayload,
  buildAttendanceCheckOutPath,
  buildAttendanceDetailsPath,
  buildAttendanceListParams,
  buildAttendanceSummaryParams,
  mapAttendanceGymsResponse,
  mapAttendanceListResponse,
  mapAttendanceResponse,
  mapAttendanceSummaryResponse,
} from './attendanceApiContract'

export const getAttendance = async (filters, { signal } = {}) => {
  const response = await apiClient.get(ATTENDANCE_API_PATH, {
    params: buildAttendanceListParams(filters),
    signal,
  })

  return mapAttendanceListResponse(response)
}

export const getAttendanceDetails = async (attendanceId, { signal } = {}) => {
  const response = await apiClient.get(
    buildAttendanceDetailsPath(attendanceId),
    { signal },
  )

  return mapAttendanceResponse(response)
}

export const getAttendanceSummary = async (filters, { signal } = {}) => {
  const response = await apiClient.get(`${ATTENDANCE_API_PATH}/summary`, {
    params: buildAttendanceSummaryParams(filters),
    signal,
  })

  return mapAttendanceSummaryResponse(response)
}

export const getAttendanceGyms = async ({ signal } = {}) => {
  const response = await apiClient.get(`${ATTENDANCE_API_PATH}/gyms`, {
    signal,
  })

  return mapAttendanceGymsResponse(response)
}

export const createManualCheckIn = async (fields) => {
  const payload = buildAttendanceCheckInPayload(fields)
  const response = await withCsrf((token) =>
    apiClient.post(
      `${ATTENDANCE_API_PATH}/check-in`,
      payload,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapAttendanceResponse(response)
}

export const checkOutAttendance = async (attendanceId) => {
  const response = await withCsrf((token) =>
    apiClient.patch(
      buildAttendanceCheckOutPath(attendanceId),
      {},
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapAttendanceResponse(response)
}
