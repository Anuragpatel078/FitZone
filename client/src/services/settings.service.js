import apiClient from './apiClient'
import { withCsrf } from './csrf.service'
import {
  buildGymSettingsPath,
  buildGymSettingsPayload,
  buildOwnerProfilePayload,
  mapGymSettingsResponse,
  mapOwnerProfileResponse,
  mapSettingsOverviewResponse,
  SETTINGS_API_PATH,
} from './settingsApiContract'

export const getSettingsOverview = async ({ signal } = {}) => {
  const response = await apiClient.get(SETTINGS_API_PATH, { signal })
  return mapSettingsOverviewResponse(response)
}

export const getGymSettings = async (gymId, { signal } = {}) => {
  const response = await apiClient.get(buildGymSettingsPath(gymId), { signal })
  return mapGymSettingsResponse(response)
}

export const updateOwnerProfile = async (fields) => {
  const payload = buildOwnerProfilePayload(fields)
  const response = await withCsrf((token) =>
    apiClient.patch(`${SETTINGS_API_PATH}/profile`, payload, {
      headers: { 'X-CSRF-Token': token },
    }),
  )

  return mapOwnerProfileResponse(response)
}

export const updateGymSettings = async (gymId, fields) => {
  const path = buildGymSettingsPath(gymId)
  const payload = buildGymSettingsPayload(fields)
  const response = await withCsrf((token) =>
    apiClient.patch(path, payload, {
      headers: { 'X-CSRF-Token': token },
    }),
  )

  return mapGymSettingsResponse(response)
}
