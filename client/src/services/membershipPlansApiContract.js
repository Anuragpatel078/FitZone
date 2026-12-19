import { isPayablePrice } from '../utils/price.js'
const PLAN_FIELDS = [
  'name',
  'description',
  'duration',
  'price',
  'features',
  'isActive',
]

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

const requireFiniteNumber = (value, message) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(message)
  }

  return value
}

const mapPlan = (rawPlan) => {
  const plan = requireObject(rawPlan, 'Invalid membership plan response.')

  if (!Array.isArray(plan.features) || typeof plan.isActive !== 'boolean') {
    throw new Error('Invalid membership plan response.')
  }

  return {
    id: requireString(plan.id, 'Invalid membership plan response.'),
    name: requireString(plan.name, 'Invalid membership plan response.'),
    description: plan.description === null || plan.description === undefined
      ? null
      : requireString(plan.description, 'Invalid membership plan response.'),
    duration: requireFiniteNumber(
      plan.duration,
      'Invalid membership plan response.',
    ),
    price: requireFiniteNumber(plan.price, 'Invalid membership plan response.'),
    features: plan.features.map((feature) =>
      requireString(feature, 'Invalid membership plan response.')
    ),
    isActive: plan.isActive,
    createdAt: plan.createdAt ?? null,
    updatedAt: plan.updatedAt ?? null,
  }
}

export const MEMBERSHIP_PLANS_API_PATH = '/membership-plans'

export const buildMembershipPlanDetailsPath = (planId) =>
  `${MEMBERSHIP_PLANS_API_PATH}/${encodeURIComponent(planId)}`

export const buildMembershipPlanListParams = ({
  page,
  limit,
  search,
  isActive,
}) => {
  const params = { page, limit }
  const normalizedSearch = search?.trim()

  if (normalizedSearch) {
    params.search = normalizedSearch
  }

  if (isActive === true || isActive === false) {
    params.isActive = String(isActive)
  }

  return params
}

export const buildMembershipPlanWritePayload = (fields) => {
  if (Object.hasOwn(fields, 'price') && !isPayablePrice(fields.price)) {
    throw new Error('Enter a positive price with at most two decimal places.')
  }
  const payload = {}

  PLAN_FIELDS.forEach((field) => {
    if (Object.hasOwn(fields, field)) {
      payload[field] = field === 'features'
        ? [...fields.features]
        : fields[field]
    }
  })

  return payload
}

export const mapMembershipPlansListResponse = (response) => {
  const data = requireApiData(response, 'Invalid membership plans response.')
  const pagination = requireObject(
    data.pagination,
    'Invalid membership plans response.',
  )

  if (
    !Array.isArray(data.plans)
    || !Number.isInteger(pagination.page)
    || !Number.isInteger(pagination.limit)
    || !Number.isInteger(pagination.total)
    || !Number.isInteger(pagination.totalPages)
  ) {
    throw new Error('Invalid membership plans response.')
  }

  return {
    plans: data.plans.map(mapPlan),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: pagination.totalPages,
    },
  }
}

export const mapMembershipPlanResponse = (response) => {
  const data = requireApiData(response, 'Invalid membership plan response.')

  return { plan: mapPlan(data.plan) }
}

export const getMembershipPlanFieldErrors = (error) => {
  const fields = new Set(PLAN_FIELDS)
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

export const isHistoricalMembershipPlanConflict = (error) =>
  error?.statusCode === 409
  && /memberships reference this plan/i.test(error.message || '')

export const getMembershipPlanErrorMessage = (error, scope = 'list') => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to manage membership plans.'
    case 404:
      if (scope === 'detail') {
        return 'This membership plan was not found or is no longer available.'
      }

      return scope === 'mutation'
        ? 'The membership plan or gym context could not be found.'
        : 'Membership plans could not be found.'
    case 409:
      return error.message || 'This plan conflicts with existing plan data.'
    case 501:
      return error.message || 'This membership plan operation is unavailable.'
    default:
      return error?.message || 'Unable to load membership plans. Please try again.'
  }
}
