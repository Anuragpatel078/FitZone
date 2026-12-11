import apiClient from './apiClient'
import { withCsrf } from './csrf.service'
import {
  buildMembersListParams,
  mapMemberDetailsResponse,
  mapMemberUpdateResponse,
  mapMembersListResponse,
} from './membersApiContract'

export const getMembers = async (filters, { signal } = {}) => {
  const response = await apiClient.get('/members', {
    params: buildMembersListParams(filters),
    signal,
  })

  return mapMembersListResponse(response)
}

export const getMemberDetails = async (memberId, { signal } = {}) => {
  const response = await apiClient.get(
    `/members/${encodeURIComponent(memberId)}`,
    { signal },
  )

  return mapMemberDetailsResponse(response)
}

export const updateMemberProfile = async (memberId, profile) => {
  const response = await withCsrf((token) =>
    apiClient.patch(
      `/members/${encodeURIComponent(memberId)}`,
      profile,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapMemberUpdateResponse(response)
}
