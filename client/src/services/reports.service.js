import apiClient from './apiClient'
import {
  buildReportsParams,
  mapReportsResponse,
  REPORTS_API_PATH,
} from './reportsApiContract'

export const getReports = async (filters, { signal } = {}) => {
  const response = await apiClient.get(REPORTS_API_PATH, {
    params: buildReportsParams(filters),
    signal,
  })

  return mapReportsResponse(response)
}
