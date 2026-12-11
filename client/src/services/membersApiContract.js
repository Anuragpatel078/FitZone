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

const mapMember = (rawMember) => {
  const member = requireObject(rawMember, 'Invalid member response.')

  if (
    typeof member.id !== 'string'
    || typeof member.name !== 'string'
    || typeof member.email !== 'string'
    || typeof member.isActive !== 'boolean'
  ) {
    throw new Error('Invalid member response.')
  }

  return {
    id: member.id,
    name: member.name,
    email: member.email,
    phone: member.phone ?? null,
    profileImage: member.profileImage ?? null,
    isActive: member.isActive,
    emailVerified: member.emailVerified === true,
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  }
}

const mapPlan = (rawPlan) => {
  if (rawPlan === null || rawPlan === undefined) {
    return null
  }

  const plan = requireObject(rawPlan, 'Invalid membership plan response.')

  return {
    id: plan.id,
    name: plan.name,
    duration: plan.duration,
    price: plan.price,
    isActive: plan.isActive,
  }
}

const mapMembership = (rawMembership) => {
  const membership = requireObject(
    rawMembership,
    'Invalid member membership response.',
  )

  if (
    typeof membership.id !== 'string'
    || typeof membership.status !== 'string'
  ) {
    throw new Error('Invalid member membership response.')
  }

  return {
    id: membership.id,
    status: membership.status,
    startDate: membership.startDate,
    endDate: membership.endDate,
    plan: mapPlan(membership.plan),
  }
}

export const buildMembersListParams = ({
  page,
  limit,
  search,
  membershipStatus,
  accountStatus,
}) => {
  const params = { page, limit }
  const normalizedSearch = search?.trim()

  if (normalizedSearch) {
    params.search = normalizedSearch
  }

  if (membershipStatus && membershipStatus !== 'all') {
    params.membershipStatus = membershipStatus
  }

  if (accountStatus && accountStatus !== 'all') {
    params.accountStatus = accountStatus
  }

  return params
}

export const mapMembersListResponse = (response) => {
  const data = requireApiData(response, 'Invalid members list response.')

  if (
    !Array.isArray(data.members)
    || !data.pagination
    || !Number.isInteger(data.pagination.page)
    || !Number.isInteger(data.pagination.limit)
    || !Number.isInteger(data.pagination.total)
    || !Number.isInteger(data.pagination.totalPages)
  ) {
    throw new Error('Invalid members list response.')
  }

  return {
    members: data.members.map((entry) => {
      const result = requireObject(entry, 'Invalid member list item.')

      return {
        ...mapMember(result.member),
        membership: mapMembership(result.membership),
      }
    }),
    pagination: {
      page: data.pagination.page,
      limit: data.pagination.limit,
      total: data.pagination.total,
      totalPages: data.pagination.totalPages,
    },
  }
}

export const mapMemberDetailsResponse = (response) => {
  const data = requireApiData(response, 'Invalid member details response.')

  if (
    !Array.isArray(data.memberships)
    || !Array.isArray(data.paymentHistory)
    || !Array.isArray(data.attendanceHistory)
  ) {
    throw new Error('Invalid member details response.')
  }

  return {
    member: mapMember(data.member),
    memberships: data.memberships.map((membership) => ({
      ...mapMembership(membership),
      createdAt: membership.createdAt,
    })),
    paymentHistory: data.paymentHistory.map((payment) => ({
      id: payment.id,
      date: payment.date,
      planName: payment.planName ?? null,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
    })),
    attendanceHistory: data.attendanceHistory.map((entry) => ({
      id: entry.id,
      checkIn: entry.checkIn,
      checkOut: entry.checkOut ?? null,
      attendanceDate: entry.attendanceDate,
      method: entry.method,
    })),
  }
}

export const mapMemberUpdateResponse = (response) => {
  const data = requireApiData(response, 'Invalid member update response.')
  return mapMember(data.member)
}

export const getMemberProfileErrorMessage = (error) => {
  if (error?.statusCode === 409) {
    return error.message
      || 'This member is associated with multiple gyms and cannot be edited here.'
  }

  return error?.message || 'Unable to update this member profile.'
}
