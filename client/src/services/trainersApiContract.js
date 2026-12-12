const TRAINER_FIELDS = [
  'name',
  'email',
  'phone',
  'profileImage',
  'specialization',
  'experience',
  'bio',
  'availability',
]

const trainerIdPattern = /^[a-f\d]{24}$/i

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireApiData = (response, message) => {
  const envelope = requireObject(response, message)

  if (envelope.success !== true) {
    throw new Error(envelope.message || message)
  }

  return requireObject(envelope.data, message)
}

const requireString = (value, message) => {
  if (typeof value !== 'string') {
    throw new Error(message)
  }

  return value
}

const requireNullableString = (value, message) => {
  if (value === null || value === undefined) {
    return null
  }

  return requireString(value, message)
}

const mapTrainer = (rawTrainer) => {
  const trainer = requireObject(rawTrainer, 'Invalid trainer response.')

  if (
    typeof trainer.id !== 'string'
    || !trainerIdPattern.test(trainer.id)
    || typeof trainer.isActive !== 'boolean'
    || !Number.isSafeInteger(trainer.experience)
    || trainer.experience < 0
  ) {
    throw new Error('Invalid trainer response.')
  }

  return {
    id: trainer.id,
    name: requireString(trainer.name, 'Invalid trainer response.'),
    email: requireString(trainer.email, 'Invalid trainer response.'),
    phone: requireString(trainer.phone, 'Invalid trainer response.'),
    profileImage: requireNullableString(
      trainer.profileImage,
      'Invalid trainer response.',
    ),
    specialization: requireString(
      trainer.specialization,
      'Invalid trainer response.',
    ),
    experience: trainer.experience,
    bio: requireNullableString(trainer.bio, 'Invalid trainer response.'),
    availability: requireNullableString(
      trainer.availability,
      'Invalid trainer response.',
    ),
    isActive: trainer.isActive,
    createdAt: trainer.createdAt ?? null,
    updatedAt: trainer.updatedAt ?? null,
  }
}

export const TRAINERS_API_PATH = '/trainers'

export const buildTrainerDetailsPath = (trainerId) =>
  `${TRAINERS_API_PATH}/${encodeURIComponent(trainerId)}`

export const buildTrainerStatusPath = (trainerId) =>
  `${buildTrainerDetailsPath(trainerId)}/status`

export const buildTrainerListParams = ({
  page,
  limit,
  search,
  status,
}) => {
  const params = { page, limit }
  const normalizedSearch = search?.trim()

  if (normalizedSearch) {
    params.search = normalizedSearch
  }

  if (status === 'active' || status === 'inactive') {
    params.status = status
  }

  return params
}

export const buildTrainerWritePayload = (fields) => {
  const payload = {}

  TRAINER_FIELDS.forEach((field) => {
    if (Object.hasOwn(fields, field)) {
      payload[field] = fields[field]
    }
  })

  return payload
}

export const buildTrainerStatusPayload = (isActive) => {
  if (typeof isActive !== 'boolean') {
    throw new Error('Trainer status must be a boolean.')
  }

  return { isActive }
}

export const mapTrainersListResponse = (response) => {
  const data = requireApiData(response, 'Invalid trainers list response.')
  const pagination = requireObject(
    data.pagination,
    'Invalid trainers list response.',
  )

  if (
    !Array.isArray(data.trainers)
    || !Number.isInteger(pagination.page)
    || !Number.isInteger(pagination.limit)
    || !Number.isInteger(pagination.total)
    || !Number.isInteger(pagination.totalPages)
  ) {
    throw new Error('Invalid trainers list response.')
  }

  return {
    trainers: data.trainers.map(mapTrainer),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: pagination.totalPages,
    },
  }
}

export const mapTrainerResponse = (response) => {
  const data = requireApiData(response, 'Invalid trainer response.')

  return { trainer: mapTrainer(data.trainer) }
}

export const getTrainerFieldErrors = (error) => {
  const fields = new Set(TRAINER_FIELDS)
  const fieldErrors = {}

  if (!Array.isArray(error?.errors)) {
    return fieldErrors
  }

  error.errors.forEach((item) => {
    if (typeof item?.field !== 'string' || typeof item.message !== 'string') {
      return
    }

    const field = item.field.split('.')[0]

    if (fields.has(field)) {
      fieldErrors[field] = item.message
    }
  })

  return fieldErrors
}

export const getTrainerErrorMessage = (error, scope = 'list') => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to manage trainers.'
    case 404:
      return scope === 'detail'
        ? 'This trainer was not found or is no longer available.'
        : 'The trainer or gym context could not be found.'
    case 409:
      return error.message || 'This trainer conflicts with existing records.'
    case 400:
    case 422:
      return error.message || 'Check the trainer details and try again.'
    default:
      return error?.message || 'Unable to load trainers. Please try again.'
  }
}
