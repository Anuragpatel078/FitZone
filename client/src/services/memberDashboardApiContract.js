const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const MAX_RANGE_DAYS = 366
const MAX_PAGE = 1_000_000
const MAX_PAGE_SIZE = 100
const membershipStatuses = new Set([
  'active',
  'upcoming',
  'expired',
  'pending',
  'cancelled',
])
const paymentStatuses = new Set(['pending', 'completed', 'failed', 'refunded'])

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireArray = (value, message) => {
  if (!Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireString = (value, message) => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(message)
  }

  return value
}

const requireNullableString = (value, message) => {
  if (value === null) {
    return null
  }

  return requireString(value, message)
}

const requireDate = (value, message) => {
  const date = requireString(value, message)

  if (!DATE_PATTERN.test(date)) {
    throw new Error(message)
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`)

  if (
    Number.isNaN(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(message)
  }

  return date
}

const requireTimestamp = (value, message) => {
  const timestamp = requireString(value, message)

  if (Number.isNaN(Date.parse(timestamp))) {
    throw new Error(message)
  }

  return timestamp
}

const requireCount = (value, message) => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(message)
  }

  return value
}

const requireAmount = (value, message) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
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

const mapProfile = (rawProfile) => {
  const profile = requireObject(rawProfile, 'Invalid member profile response.')

  if (
    typeof profile.id !== 'string'
    || !OBJECT_ID_PATTERN.test(profile.id)
  ) {
    throw new Error('Invalid member profile response.')
  }

  return {
    id: profile.id,
    name: requireString(profile.name, 'Invalid member profile response.'),
    email: requireString(profile.email, 'Invalid member profile response.'),
    phone: profile.phone === null
      ? null
      : requireNullableString(profile.phone, 'Invalid member profile response.'),
    profileImage: profile.profileImage === null
      ? null
      : requireNullableString(
        profile.profileImage,
        'Invalid member profile response.',
      ),
  }
}

const mapPlanSummary = (rawPlan) => {
  if (rawPlan === null) {
    return null
  }

  const plan = requireObject(rawPlan, 'Invalid member plan response.')

  if (
    typeof plan.id !== 'string'
    || !OBJECT_ID_PATTERN.test(plan.id)
  ) {
    throw new Error('Invalid member plan response.')
  }

  return {
    id: plan.id,
    name: requireString(plan.name, 'Invalid member plan response.'),
    durationDays: requireCount(
      plan.durationDays,
      'Invalid member plan response.',
    ),
  }
}

const mapMembership = (rawMembership) => {
  if (rawMembership === null) {
    return null
  }

  const membership = requireObject(
    rawMembership,
    'Invalid member membership response.',
  )

  if (
    typeof membership.id !== 'string'
    || !OBJECT_ID_PATTERN.test(membership.id)
    || !membershipStatuses.has(membership.status)
  ) {
    throw new Error('Invalid member membership response.')
  }

  return {
    id: membership.id,
    status: membership.status,
    startDate: requireTimestamp(
      membership.startDate,
      'Invalid member membership response.',
    ),
    endDate: requireTimestamp(
      membership.endDate,
      'Invalid member membership response.',
    ),
    expiresInDays: membership.expiresInDays === null
      ? null
      : requireCount(
        membership.expiresInDays,
        'Invalid member membership response.',
      ),
    plan: mapPlanSummary(membership.plan),
    createdAt: requireTimestamp(
      membership.createdAt,
      'Invalid member membership response.',
    ),
  }
}

const mapNotification = (rawNotification) => {
  const notification = requireObject(
    rawNotification,
    'Invalid member notification response.',
  )

  if (
    typeof notification.id !== 'string'
    || !OBJECT_ID_PATTERN.test(notification.id)
    || typeof notification.isRead !== 'boolean'
  ) {
    throw new Error('Invalid member notification response.')
  }

  return {
    id: notification.id,
    title: requireString(
      notification.title,
      'Invalid member notification response.',
    ),
    message: requireString(
      notification.message,
      'Invalid member notification response.',
    ),
    type: requireString(
      notification.type,
      'Invalid member notification response.',
    ),
    isRead: notification.isRead,
    createdAt: requireTimestamp(
      notification.createdAt,
      'Invalid member notification response.',
    ),
  }
}

const mapPagination = (rawPagination, message) => {
  const pagination = requireObject(rawPagination, message)
  const result = {
    page: requireCount(pagination.page, message),
    limit: requireCount(pagination.limit, message),
    total: requireCount(pagination.total, message),
    totalPages: requireCount(pagination.totalPages, message),
  }

  if (result.page < 1 || result.limit < 1 || result.limit > MAX_PAGE_SIZE) {
    throw new Error(message)
  }

  return result
}

const parseDateInput = (value, message) => {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    throw new Error(message)
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(message)
  }

  return date
}

const buildPaginationParams = ({ page = 1, limit = 20 } = {}) => {
  if (
    !Number.isSafeInteger(page)
    || page < 1
    || page > MAX_PAGE
    || !Number.isSafeInteger(limit)
    || limit < 1
    || limit > MAX_PAGE_SIZE
  ) {
    throw new Error('Choose a valid page and page size.')
  }

  return { page, limit }
}

export const MEMBER_DASHBOARD_API_PATH = '/member'
export const MEMBER_OVERVIEW_API_PATH =
  `${MEMBER_DASHBOARD_API_PATH}/overview`
export const MEMBER_PAYMENTS_API_PATH =
  `${MEMBER_DASHBOARD_API_PATH}/payments`
export const MEMBER_ATTENDANCE_API_PATH =
  `${MEMBER_DASHBOARD_API_PATH}/attendance`
export const MEMBER_NOTIFICATIONS_API_PATH =
  `${MEMBER_DASHBOARD_API_PATH}/notifications`

export const buildMemberPaginationParams = (pagination) =>
  buildPaginationParams(pagination)

export const buildMemberAttendanceParams = ({
  page = 1,
  limit = 20,
  startDate,
  endDate,
} = {}) => {
  const params = buildPaginationParams({ page, limit })

  if (Boolean(startDate) !== Boolean(endDate)) {
    throw new Error('Provide both an attendance start date and end date.')
  }

  if (startDate && endDate) {
    const start = parseDateInput(
      startDate,
      'Choose a valid attendance date range.',
    )
    const end = parseDateInput(
      endDate,
      'Choose a valid attendance date range.',
    )
    const rangeDays =
      (end.getTime() - start.getTime()) / DAY_IN_MILLISECONDS + 1

    if (rangeDays < 1) {
      throw new Error('The attendance start date must be on or before its end date.')
    }

    if (rangeDays > MAX_RANGE_DAYS) {
      throw new Error('Choose an attendance date range of 366 days or fewer.')
    }

    params.startDate = startDate
    params.endDate = endDate
  }

  return params
}

export const mapMemberOverviewResponse = (response) => {
  const data = requireApiData(response, 'Invalid member dashboard response.')
  const membership = requireObject(
    data.membership,
    'Invalid member membership response.',
  )
  const notifications = requireObject(
    data.notifications,
    'Invalid member notification response.',
  )

  if (!Array.isArray(membership.previous)) {
    throw new Error('Invalid member membership response.')
  }

  return {
    profile: mapProfile(data.profile),
    membership: {
      current: mapMembership(membership.current),
      previous: membership.previous.map(mapMembership),
    },
    notifications: {
      unreadCount: requireCount(
        notifications.unreadCount,
        'Invalid member notification response.',
      ),
      recent: requireArray(
        notifications.recent,
        'Invalid member notification response.',
      ).map(mapNotification),
    },
  }
}

export const mapMemberPaymentsResponse = (response) => {
  const data = requireApiData(response, 'Invalid member payments response.')
  const payments = requireArray(data.payments, 'Invalid member payments response.')

  return {
    payments: payments.map((rawPayment) => {
      const payment = requireObject(
        rawPayment,
        'Invalid member payment response.',
      )

      if (
        typeof payment.id !== 'string'
        || !OBJECT_ID_PATTERN.test(payment.id)
        || typeof payment.membershipId !== 'string'
        || !OBJECT_ID_PATTERN.test(payment.membershipId)
        || !paymentStatuses.has(payment.status)
        || typeof payment.currency !== 'string'
        || !/^[A-Z]{3}$/.test(payment.currency)
      ) {
        throw new Error('Invalid member payment response.')
      }

      let invoice = null

      if (payment.invoice !== null) {
        const rawInvoice = requireObject(
          payment.invoice,
          'Invalid member invoice response.',
        )
        invoice = {
          invoiceNumber: requireString(
            rawInvoice.invoiceNumber,
            'Invalid member invoice response.',
          ),
          amount: requireAmount(
            rawInvoice.amount,
            'Invalid member invoice response.',
          ),
          tax: requireAmount(rawInvoice.tax, 'Invalid member invoice response.'),
          total: requireAmount(
            rawInvoice.total,
            'Invalid member invoice response.',
          ),
          issuedAt: requireTimestamp(
            rawInvoice.issuedAt,
            'Invalid member invoice response.',
          ),
        }
      }

      return {
        id: payment.id,
        membershipId: payment.membershipId,
        amount: requireAmount(
          payment.amount,
          'Invalid member payment response.',
        ),
        currency: payment.currency,
        status: payment.status,
        createdAt: requireTimestamp(
          payment.createdAt,
          'Invalid member payment response.',
        ),
        updatedAt: requireTimestamp(
          payment.updatedAt,
          'Invalid member payment response.',
        ),
        invoice,
      }
    }),
    pagination: mapPagination(data.pagination, 'Invalid member payments pagination response.'),
  }
}

export const mapMemberAttendanceResponse = (response) => {
  const data = requireApiData(response, 'Invalid member attendance response.')
  const attendance = requireArray(
    data.attendance,
    'Invalid member attendance response.',
  ).map((rawAttendance) => {
    const entry = requireObject(
      rawAttendance,
      'Invalid member attendance record response.',
    )

    if (
      typeof entry.id !== 'string'
      || !OBJECT_ID_PATTERN.test(entry.id)
      || typeof entry.gymId !== 'string'
      || !OBJECT_ID_PATTERN.test(entry.gymId)
      || !['QR', 'manual'].includes(entry.method)
    ) {
      throw new Error('Invalid member attendance record response.')
    }

    return {
      id: entry.id,
      gymId: entry.gymId,
      gymName: entry.gymName === null
        ? null
        : requireNullableString(
          entry.gymName,
          'Invalid member attendance record response.',
        ),
      checkIn: requireTimestamp(
        entry.checkIn,
        'Invalid member attendance record response.',
      ),
      checkOut: entry.checkOut === null
        ? null
        : requireTimestamp(
          entry.checkOut,
          'Invalid member attendance record response.',
        ),
      attendanceDate: requireTimestamp(
        entry.attendanceDate,
        'Invalid member attendance record response.',
      ),
      method: entry.method,
      createdAt: requireTimestamp(
        entry.createdAt,
        'Invalid member attendance record response.',
      ),
    }
  })

  let dateRange = null
  if (data.dateRange !== undefined) {
    const rawDateRange = requireObject(
      data.dateRange,
      'Invalid member attendance date range response.',
    )

    if (
      rawDateRange.timeZone !== 'UTC'
      || rawDateRange.endInclusive !== true
    ) {
      throw new Error('Invalid member attendance date range response.')
    }

    dateRange = {
      startDate: requireDate(
        rawDateRange.startDate,
        'Invalid member attendance date range response.',
      ),
      endDate: requireDate(
        rawDateRange.endDate,
        'Invalid member attendance date range response.',
      ),
      timeZone: 'UTC',
      endInclusive: true,
    }
  }

  return {
    attendance,
    pagination: mapPagination(
      data.pagination,
      'Invalid member attendance pagination response.',
    ),
    dateRange,
  }
}

export const mapMemberNotificationsResponse = (response) => {
  const data = requireApiData(response, 'Invalid member notifications response.')

  return {
    notifications: requireArray(
      data.notifications,
      'Invalid member notifications response.',
    ).map(mapNotification),
    unreadCount: requireCount(
      data.unreadCount,
      'Invalid member notification unread count.',
    ),
    pagination: mapPagination(
      data.pagination,
      'Invalid member notifications pagination response.',
    ),
  }
}

export const getMemberDashboardErrorMessage = (error, scope = 'dashboard') => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to view this dashboard.'
    case 400:
      return error.message || 'Check the selected filters and try again.'
    case 503:
      return 'Member dashboard data is temporarily unavailable. Try again shortly.'
    default:
      return error?.message
        || `Unable to load ${scope}. Please try again.`
  }
}
