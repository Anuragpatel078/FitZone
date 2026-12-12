import apiClient from "./apiClient.js";
import {
  buildDashboardParams,
  DASHBOARD_OVERVIEW_API_PATH,
  mapDashboardOverviewResponse,
} from "./dashboardApiContract.js";

export const createDashboardService = ({ client = apiClient } = {}) => ({
  async getOverview(filters, { signal } = {}) {
    const response = await client.get(DASHBOARD_OVERVIEW_API_PATH, {
      params: buildDashboardParams(filters),
      signal,
    });

    return mapDashboardOverviewResponse(response);
  },
});

const dashboardService = createDashboardService();

export const getDashboardOverview = (filters, options) =>
  dashboardService.getOverview(filters, options);
