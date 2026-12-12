import apiClient from './apiClient'
import { withCsrf } from './csrf.service'
import {
  buildCmsGymPath,
  buildCmsListPath,
  buildCmsPublicationPath,
  buildCmsSectionPath,
  CMS_API_PATH,
  mapCmsGymsResponse,
  mapCmsPlansResponse,
  mapCmsResponse,
  mapCmsTrainersResponse,
  mapPublicTrainersResponse,
  mapPublicWebsiteResponse,
  PUBLIC_TRAINERS_API_PATH,
  PUBLIC_WEBSITE_API_PATH,
} from './cmsApiContract'

export const getCmsGyms = async ({ signal } = {}) =>
  mapCmsGymsResponse(await apiClient.get(CMS_API_PATH, { signal }))

export const getCms = async (gymId, { signal } = {}) =>
  mapCmsResponse(await apiClient.get(buildCmsGymPath(gymId), { signal }))

const updateSection = async (gymId, section, payload) => {
  const response = await withCsrf((token) =>
    apiClient.patch(buildCmsSectionPath(gymId, section), payload, {
      headers: { 'X-CSRF-Token': token },
    }),
  )

  return response
}

export const updateCmsAbout = async (gymId, payload) =>
  mapCmsResponse(await updateSection(gymId, 'about', payload))

export const updateCmsFacilities = async (gymId, payload) =>
  mapCmsResponse(await updateSection(gymId, 'facilities', payload))

export const getCmsTrainers = async (gymId, pagination, { signal } = {}) =>
  mapCmsTrainersResponse(await apiClient.get(
    buildCmsListPath(gymId, 'trainers', pagination),
    { signal },
  ))

export const getCmsPlans = async (gymId, pagination, { signal } = {}) =>
  mapCmsPlansResponse(await apiClient.get(
    buildCmsListPath(gymId, 'plans', pagination),
    { signal },
  ))

const updatePublication = async (gymId, section, itemId, isPublished) => {
  const path = buildCmsPublicationPath(gymId, section, itemId)
  return withCsrf((token) =>
    apiClient.patch(path, { isPublished }, {
      headers: { 'X-CSRF-Token': token },
    }),
  )
}

export const updateCmsTrainerPublication = async (gymId, trainerId, isPublished) =>
  updatePublication(gymId, 'trainers', trainerId, isPublished)

export const updateCmsPlanPublication = async (gymId, planId, isPublished) =>
  updatePublication(gymId, 'plans', planId, isPublished)

export const getPublicWebsite = async ({ signal } = {}) =>
  mapPublicWebsiteResponse(await apiClient.get(PUBLIC_WEBSITE_API_PATH, { signal }))

export const getPublishedTrainers = async ({ signal } = {}) =>
  mapPublicTrainersResponse(await apiClient.get(
    PUBLIC_TRAINERS_API_PATH,
    { signal },
  ))
