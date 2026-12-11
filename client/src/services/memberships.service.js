import apiClient from './apiClient'
import {
  buildMembershipDetailsPath,
  buildMembershipListParams,
  MEMBERSHIPS_API_PATH,
  mapMembershipDetailsResponse,
  mapMembershipsListResponse,
} from './membershipsApiContract'

export const getMemberships = async (filters, { signal } = {}) => {
  const response = await apiClient.get(MEMBERSHIPS_API_PATH, {
    params: buildMembershipListParams(filters),
    signal,
  })

  return mapMembershipsListResponse(response)
}

export const getMembershipDetails = async (membershipId, { signal } = {}) => {
  const response = await apiClient.get(
    buildMembershipDetailsPath(membershipId),
    { signal },
  )

  return mapMembershipDetailsResponse(response)
}
