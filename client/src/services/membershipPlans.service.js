import apiClient from './apiClient'
import { withCsrf } from './csrf.service'
import {
  buildMembershipPlanDetailsPath,
  buildMembershipPlanListParams,
  buildMembershipPlanWritePayload,
  mapMembershipPlanResponse,
  mapMembershipPlansListResponse,
  MEMBERSHIP_PLANS_API_PATH,
} from './membershipPlansApiContract'

export const getMembershipPlans = async (filters, { signal } = {}) => {
  const response = await apiClient.get(MEMBERSHIP_PLANS_API_PATH, {
    params: buildMembershipPlanListParams(filters),
    signal,
  })

  return mapMembershipPlansListResponse(response)
}

export const getMembershipPlanDetails = async (planId, { signal } = {}) => {
  const response = await apiClient.get(
    buildMembershipPlanDetailsPath(planId),
    { signal },
  )

  return mapMembershipPlanResponse(response)
}

export const createMembershipPlan = async (fields) => {
  const payload = buildMembershipPlanWritePayload(fields)
  const response = await withCsrf((token) =>
    apiClient.post(
      MEMBERSHIP_PLANS_API_PATH,
      payload,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapMembershipPlanResponse(response)
}

export const updateMembershipPlan = async (planId, fields) => {
  const payload = buildMembershipPlanWritePayload(fields)
  const response = await withCsrf((token) =>
    apiClient.patch(
      buildMembershipPlanDetailsPath(planId),
      payload,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapMembershipPlanResponse(response)
}
