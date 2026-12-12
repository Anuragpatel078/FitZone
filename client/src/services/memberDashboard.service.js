import apiClient from './apiClient.js'
import {
  buildMemberAttendanceParams,
  buildMemberPaginationParams,
  mapMemberAttendanceResponse,
  mapMemberNotificationsResponse,
  mapMemberOverviewResponse,
  mapMemberPaymentsResponse,
  MEMBER_ATTENDANCE_API_PATH,
  MEMBER_NOTIFICATIONS_API_PATH,
  MEMBER_OVERVIEW_API_PATH,
  MEMBER_PAYMENTS_API_PATH,
} from './memberDashboardApiContract.js'

export const createMemberDashboardService = ({ client = apiClient } = {}) => ({
  async getOverview({ signal } = {}) {
    const response = await client.get(MEMBER_OVERVIEW_API_PATH, { signal })
    return mapMemberOverviewResponse(response)
  },

  async getPayments(pagination, { signal } = {}) {
    const response = await client.get(MEMBER_PAYMENTS_API_PATH, {
      params: buildMemberPaginationParams(pagination),
      signal,
    })

    return mapMemberPaymentsResponse(response)
  },

  async getAttendance(filters, { signal } = {}) {
    const response = await client.get(MEMBER_ATTENDANCE_API_PATH, {
      params: buildMemberAttendanceParams(filters),
      signal,
    })

    return mapMemberAttendanceResponse(response)
  },

  async getNotifications(pagination, { signal } = {}) {
    const response = await client.get(MEMBER_NOTIFICATIONS_API_PATH, {
      params: buildMemberPaginationParams(pagination),
      signal,
    })

    return mapMemberNotificationsResponse(response)
  },
})

const memberDashboardService = createMemberDashboardService()

export const getMemberOverview = (options) =>
  memberDashboardService.getOverview(options)

export const getMemberPayments = (pagination, options) =>
  memberDashboardService.getPayments(pagination, options)

export const getMemberAttendance = (filters, options) =>
  memberDashboardService.getAttendance(filters, options)

export const getMemberNotifications = (pagination, options) =>
  memberDashboardService.getNotifications(pagination, options)
