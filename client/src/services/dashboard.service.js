import { mapMemberNotificationsResponse as mapNotificationsResponse } from "./memberDashboardApiContract.js";
import apiClient from "./apiClient.js";
import {
  buildDashboardParams,
  DASHBOARD_OVERVIEW_API_PATH,
  mapDashboardOverviewResponse,
} from "./dashboardApiContract.js";
import { withCsrf } from "./csrf.service.js";

export const createDashboardService = ({ client = apiClient } = {}) => ({
  async getOverview(filters, { signal } = {}) {
    const response = await client.get(DASHBOARD_OVERVIEW_API_PATH, {
      params: buildDashboardParams(filters),
      signal,
    });

    return mapDashboardOverviewResponse(response);
  },

  async getNotifications(pagination, { signal } = {}) {
    const response = await client.get("/dashboard/notifications", {
      params: pagination,
      signal,
    });
    return mapNotificationsResponse(response);
  },

  async markNotificationRead(notificationId) {
    return withCsrf((csrfToken) =>
      client.patch(
        `/dashboard/notifications/${encodeURIComponent(notificationId)}/read`,
        undefined,
        { headers: { "X-CSRF-Token": csrfToken } },
      ),
    );
  },

  async markAllNotificationsRead() {
    return withCsrf((csrfToken) =>
      client.patch(
        "/dashboard/notifications/read-all",
        undefined,
        { headers: { "X-CSRF-Token": csrfToken } },
      ),
    );
  },
});

const dashboardService = createDashboardService();

export const getDashboardOverview = (filters, options) =>
  dashboardService.getOverview(filters, options);

export const getOwnerNotifications = (pagination, options) =>
  dashboardService.getNotifications(pagination, options);

export const markOwnerNotificationRead = (notificationId) =>
  dashboardService.markNotificationRead(notificationId);

export const markAllOwnerNotificationsRead = () =>
  dashboardService.markAllNotificationsRead();
