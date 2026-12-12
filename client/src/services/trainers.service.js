import apiClient from './apiClient'
import { withCsrf } from './csrf.service'
import {
  buildTrainerDetailsPath,
  buildTrainerListParams,
  buildTrainerStatusPayload,
  buildTrainerStatusPath,
  buildTrainerWritePayload,
  mapTrainerResponse,
  mapTrainersListResponse,
  TRAINERS_API_PATH,
} from './trainersApiContract'

export const getTrainers = async (filters, { signal } = {}) => {
  const response = await apiClient.get(TRAINERS_API_PATH, {
    params: buildTrainerListParams(filters),
    signal,
  })

  return mapTrainersListResponse(response)
}

export const getTrainerDetails = async (trainerId, { signal } = {}) => {
  const response = await apiClient.get(
    buildTrainerDetailsPath(trainerId),
    { signal },
  )

  return mapTrainerResponse(response)
}

export const createTrainer = async (fields) => {
  const payload = buildTrainerWritePayload(fields)
  const response = await withCsrf((token) =>
    apiClient.post(
      TRAINERS_API_PATH,
      payload,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapTrainerResponse(response)
}

export const updateTrainer = async (trainerId, fields) => {
  const payload = buildTrainerWritePayload(fields)
  const response = await withCsrf((token) =>
    apiClient.patch(
      buildTrainerDetailsPath(trainerId),
      payload,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapTrainerResponse(response)
}

export const updateTrainerStatus = async (trainerId, isActive) => {
  const payload = buildTrainerStatusPayload(isActive)
  const response = await withCsrf((token) =>
    apiClient.patch(
      buildTrainerStatusPath(trainerId),
      payload,
      { headers: { 'X-CSRF-Token': token } },
    ),
  )

  return mapTrainerResponse(response)
}
