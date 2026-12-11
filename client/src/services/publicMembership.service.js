import apiClient from './apiClient'
import {
  buildPublicMembershipPlanDetailsPath,
  mapPublicMembershipPlanResponse,
  mapPublicMembershipPlansResponse,
  PUBLIC_MEMBERSHIP_PLANS_API_PATH,
} from './publicMembershipApiContract'

export const getPublicMembershipPlans = async ({ signal } = {}) => {
  const response = await apiClient.get(PUBLIC_MEMBERSHIP_PLANS_API_PATH, {
    signal,
  })

  return mapPublicMembershipPlansResponse(response)
}

export const getPublicMembershipPlanDetails = async (planId, { signal } = {}) => {
  const response = await apiClient.get(
    buildPublicMembershipPlanDetailsPath(planId),
    { signal },
  )

  return mapPublicMembershipPlanResponse(response)
}
