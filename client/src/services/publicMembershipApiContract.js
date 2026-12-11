export const PUBLIC_MEMBERSHIP_PLANS_API_PATH =
  '/public/membership-plans'

const planIdPattern = /^[a-f\d]{24}$/i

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

const mapPublicPlan = (rawPlan) => {
  const plan = requireObject(rawPlan, 'Invalid public membership plan.')
  const name = requireString(plan.name, 'Invalid public membership plan.')
  const description = plan.description === null || plan.description === undefined
    ? ''
    : requireString(plan.description, 'Invalid public membership plan.')

  if (
    typeof plan.id !== 'string'
    || !planIdPattern.test(plan.id)
    || !name.trim()
    || name.length > 100
    || description.length > 1000
    || !Number.isSafeInteger(plan.duration)
    || plan.duration < 1
    || typeof plan.price !== 'number'
    || !Number.isFinite(plan.price)
    || plan.price < 0
    || !Array.isArray(plan.features)
    || plan.features.length > 50
    || plan.features.some((feature) =>
      typeof feature !== 'string'
      || !feature.trim()
      || feature.length > 200
    )
    || plan.isActive !== true
  ) {
    throw new Error('Invalid public membership plan.')
  }

  return {
    id: plan.id,
    name,
    description,
    duration: plan.duration,
    durationLabel: `${plan.duration} ${plan.duration === 1 ? 'day' : 'days'}`,
    price: plan.price,
    features: [...plan.features],
    isActive: true,
    popular: false,
  }
}

export const buildPublicMembershipPlanDetailsPath = (planId) =>
  `${PUBLIC_MEMBERSHIP_PLANS_API_PATH}/${encodeURIComponent(planId)}`

export const mapPublicMembershipPlansResponse = (response) => {
  const data = requireApiData(response, 'Invalid public membership plans response.')

  if (!Array.isArray(data.plans)) {
    throw new Error('Invalid public membership plans response.')
  }

  return data.plans.map(mapPublicPlan)
}

export const mapPublicMembershipPlanResponse = (response) => {
  const data = requireApiData(response, 'Invalid public membership plan response.')

  return { plan: mapPublicPlan(data.plan) }
}

export const getPublicMembershipErrorMessage = (error, scope = 'list') => {
  switch (error?.statusCode) {
    case 400:
      return 'The selected membership plan link is invalid.'
    case 404:
      return scope === 'detail'
        ? 'This membership plan is unavailable or no longer exists.'
        : 'No public membership plans were found.'
    case 409:
      return 'The public membership catalog is currently unavailable.'
    default:
      return 'Membership plan information could not be loaded. Please try again.'
  }
}
