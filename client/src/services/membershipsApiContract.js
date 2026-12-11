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

const mapNullableString = (value, message) => {
  if (value === null || value === undefined) {
    return null
  }

  return requireString(value, message)
}

const mapMembership = (rawMembership) => {
  const membership = requireObject(
    rawMembership,
    'Invalid membership response.',
  )

  return {
    id: requireString(membership.id, 'Invalid membership response.'),
    status: requireString(membership.status, 'Invalid membership response.'),
    startDate: mapNullableString(
      membership.startDate,
      'Invalid membership response.',
    ),
    endDate: mapNullableString(
      membership.endDate,
      'Invalid membership response.',
    ),
    createdAt: mapNullableString(
      membership.createdAt,
      'Invalid membership response.',
    ),
    updatedAt: mapNullableString(
      membership.updatedAt,
      'Invalid membership response.',
    ),
  }
}

const mapMember = (rawMember) => {
  const member = requireObject(rawMember, 'Invalid membership member response.')

  return {
    id: requireString(member.id, 'Invalid membership member response.'),
    name: requireString(member.name, 'Invalid membership member response.'),
    email: requireString(member.email, 'Invalid membership member response.'),
    phone: mapNullableString(
      member.phone,
      'Invalid membership member response.',
    ),
    profileImage: mapNullableString(
      member.profileImage,
      'Invalid membership member response.',
    ),
  }
}

const mapPlan = (rawPlan) => {
  if (rawPlan === null || rawPlan === undefined) {
    return null
  }

  const plan = requireObject(rawPlan, 'Invalid membership plan response.')

  if (typeof plan.isActive !== 'boolean') {
    throw new Error('Invalid membership plan response.')
  }

  return {
    id: requireString(plan.id, 'Invalid membership plan response.'),
    name: requireString(plan.name, 'Invalid membership plan response.'),
    duration: requireFiniteNumber(
      plan.duration,
      'Invalid membership plan response.',
    ),
    price: requireFiniteNumber(
      plan.price,
      'Invalid membership plan response.',
    ),
    isActive: plan.isActive,
  }
}

const mapPaymentSummary = (rawPayment) => {
  if (rawPayment === null || rawPayment === undefined) {
    return null
  }

  const payment = requireObject(
    rawPayment,
    'Invalid membership payment response.',
  )

  return {
    amount: requireFiniteNumber(
      payment.amount,
      'Invalid membership payment response.',
    ),
    currency: requireString(
      payment.currency,
      'Invalid membership payment response.',
    ),
    status: requireString(
      payment.status,
      'Invalid membership payment response.',
    ),
    createdAt: mapNullableString(
      payment.createdAt,
      'Invalid membership payment response.',
    ),
  }
}

const mapPaymentHistoryItem = (rawPayment) => {
  const payment = requireObject(
    rawPayment,
    'Invalid membership payment history response.',
  )

  return {
    amount: requireFiniteNumber(
      payment.amount,
      'Invalid membership payment history response.',
    ),
    currency: requireString(
      payment.currency,
      'Invalid membership payment history response.',
    ),
    status: requireString(
      payment.status,
      'Invalid membership payment history response.',
    ),
    createdAt: mapNullableString(
      payment.createdAt,
      'Invalid membership payment history response.',
    ),
  }
}

const mapInvoiceHistoryItem = (rawInvoice) => {
  const invoice = requireObject(
    rawInvoice,
    'Invalid membership invoice history response.',
  )

  return {
    invoiceNumber: requireString(
      invoice.invoiceNumber,
      'Invalid membership invoice history response.',
    ),
    amount: requireFiniteNumber(
      invoice.amount,
      'Invalid membership invoice history response.',
    ),
    tax: requireFiniteNumber(
      invoice.tax,
      'Invalid membership invoice history response.',
    ),
    total: requireFiniteNumber(
      invoice.total,
      'Invalid membership invoice history response.',
    ),
    issuedAt: mapNullableString(
      invoice.issuedAt,
      'Invalid membership invoice history response.',
    ),
  }
}

export const MEMBERSHIPS_API_PATH = '/memberships'

export const buildMembershipDetailsPath = (membershipId) =>
  `${MEMBERSHIPS_API_PATH}/${encodeURIComponent(membershipId)}`

export const buildMembershipListParams = ({
  page,
  limit,
  search,
  membershipStatus,
  membershipPlanId,
}) => {
  const params = { page, limit }
  const normalizedSearch = search?.trim()

  if (normalizedSearch) {
    params.search = normalizedSearch
  }

  if (membershipStatus && membershipStatus !== 'all') {
    params.membershipStatus = membershipStatus
  }

  if (membershipPlanId && membershipPlanId !== 'all') {
    params.membershipPlanId = membershipPlanId
  }

  return params
}

export const mapMembershipsListResponse = (response) => {
  const data = requireApiData(response, 'Invalid memberships list response.')
  const pagination = requireObject(
    data.pagination,
    'Invalid memberships list response.',
  )

  if (
    !Array.isArray(data.memberships)
    || !Number.isInteger(pagination.page)
    || !Number.isInteger(pagination.limit)
    || !Number.isInteger(pagination.total)
    || !Number.isInteger(pagination.totalPages)
  ) {
    throw new Error('Invalid memberships list response.')
  }

  return {
    memberships: data.memberships.map((rawEntry) => {
      const entry = requireObject(
        rawEntry,
        'Invalid membership list item.',
      )

      return {
        membership: mapMembership(entry.membership),
        member: mapMember(entry.member),
        plan: mapPlan(entry.plan),
        paymentSummary: mapPaymentSummary(entry.paymentSummary),
      }
    }),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: pagination.totalPages,
    },
  }
}

export const mapMembershipDetailsResponse = (response) => {
  const data = requireApiData(
    response,
    'Invalid membership details response.',
  )

  if (
    !Array.isArray(data.paymentHistory)
    || !Array.isArray(data.invoiceHistory)
  ) {
    throw new Error('Invalid membership details response.')
  }

  return {
    membership: mapMembership(data.membership),
    member: mapMember(data.member),
    plan: mapPlan(data.plan),
    paymentHistory: data.paymentHistory.map(mapPaymentHistoryItem),
    invoiceHistory: data.invoiceHistory.map(mapInvoiceHistoryItem),
  }
}

export const getMembershipErrorMessage = (error, scope = 'list') => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to view memberships.'
    case 404:
      return scope === 'detail'
        ? 'This membership was not found or is no longer available.'
        : 'The membership records could not be found.'
    case 501:
      return error.message
        || 'Membership changes are not available through this page.'
    default:
      return error?.message || 'Unable to load memberships. Please try again.'
  }
}
