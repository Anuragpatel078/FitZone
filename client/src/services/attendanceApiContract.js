const attendanceIdPattern = /^[a-f\d]{24}$/i
const datePattern = /^\d{4}-\d{2}-\d{2}$/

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

const requireTimestamp = (value, message) => {
  const timestamp = requireString(value, message)

  if (Number.isNaN(Date.parse(timestamp))) {
    throw new Error(message)
  }

  return timestamp
}

const mapMember = (rawMember) => {
  if (rawMember === null || rawMember === undefined) {
    return null
  }

  const member = requireObject(rawMember, 'Invalid attendance member response.')

  if (
    typeof member.id !== 'string'
    || !attendanceIdPattern.test(member.id)
  ) {
    throw new Error('Invalid attendance member response.')
  }

  return {
    id: member.id,
    name: requireString(member.name, 'Invalid attendance member response.'),
    email: requireString(member.email, 'Invalid attendance member response.'),
    phone: requireNullableString(
      member.phone,
      'Invalid attendance member response.',
    ),
  }
}

const mapAttendance = (rawAttendance) => {
  const attendance = requireObject(
    rawAttendance,
    'Invalid attendance response.',
  )

  if (
    typeof attendance.id !== 'string'
    || !attendanceIdPattern.test(attendance.id)
    || typeof attendance.gymId !== 'string'
    || !attendanceIdPattern.test(attendance.gymId)
    || typeof attendance.method !== 'string'
  ) {
    throw new Error('Invalid attendance response.')
  }

  return {
    id: attendance.id,
    member: mapMember(attendance.member),
    gymId: attendance.gymId,
    checkIn: requireTimestamp(attendance.checkIn, 'Invalid attendance response.'),
    checkOut: attendance.checkOut === null || attendance.checkOut === undefined
      ? null
      : requireTimestamp(attendance.checkOut, 'Invalid attendance response.'),
    attendanceDate: requireTimestamp(
      attendance.attendanceDate,
      'Invalid attendance response.',
    ),
    method: attendance.method,
    createdAt: attendance.createdAt
      ? requireTimestamp(attendance.createdAt, 'Invalid attendance response.')
      : null,
    updatedAt: attendance.updatedAt
      ? requireTimestamp(attendance.updatedAt, 'Invalid attendance response.')
      : null,
  }
}

const requireCount = (value, message) => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(message)
  }

  return value
}

const mapPagination = (rawPagination) => {
  const pagination = requireObject(
    rawPagination,
    'Invalid attendance pagination response.',
  )

  return {
    page: requireCount(pagination.page, 'Invalid attendance pagination response.'),
    limit: requireCount(pagination.limit, 'Invalid attendance pagination response.'),
    total: requireCount(pagination.total, 'Invalid attendance pagination response.'),
    totalPages: requireCount(
      pagination.totalPages,
      'Invalid attendance pagination response.',
    ),
  }
}

export const ATTENDANCE_API_PATH = '/attendance'

export const buildAttendanceListParams = ({
  page = 1,
  limit = 20,
  search,
  startDate,
  endDate,
}) => {
  const params = { page, limit }
  const normalizedSearch = search?.trim()

  if (normalizedSearch) {
    params.search = normalizedSearch
  }

  if (Boolean(startDate) !== Boolean(endDate)) {
    throw new Error('Provide both a start date and an end date.')
  }

  if (startDate && endDate) {
    params.startDate = startDate
    params.endDate = endDate
  }

  return params
}

export const buildAttendanceSummaryParams = ({
  date,
  startDate,
  endDate,
}) => {
  if (date && !startDate && !endDate) {
    return { date }
  }

  if (!date && startDate && endDate) {
    return { startDate, endDate }
  }

  throw new Error('Provide either a date or a complete date range.')
}

export const buildAttendanceDetailsPath = (attendanceId) =>
  `${ATTENDANCE_API_PATH}/${encodeURIComponent(attendanceId)}`

export const buildAttendanceCheckOutPath = (attendanceId) =>
  `${buildAttendanceDetailsPath(attendanceId)}/check-out`

export const buildAttendanceCheckInPayload = ({ memberId, gymId }) => {
  if (typeof memberId !== 'string' || !attendanceIdPattern.test(memberId)) {
    throw new Error('Select a valid member before checking in.')
  }

  const payload = { memberId }

  if (gymId !== undefined && gymId !== null && gymId !== '') {
    if (typeof gymId !== 'string' || !attendanceIdPattern.test(gymId)) {
      throw new Error('Select a valid gym before checking in.')
    }

    payload.gymId = gymId
  }

  return payload
}

export const mapAttendanceListResponse = (response) => {
  const data = requireApiData(response, 'Invalid attendance list response.')

  if (!Array.isArray(data.attendance)) {
    throw new Error('Invalid attendance list response.')
  }

  return {
    attendance: data.attendance.map(mapAttendance),
    pagination: mapPagination(data.pagination),
  }
}

export const mapAttendanceResponse = (response) => {
  const data = requireApiData(response, 'Invalid attendance response.')

  return { attendance: mapAttendance(data.attendance) }
}

export const mapAttendanceGymsResponse = (response) => {
  const data = requireApiData(response, 'Invalid attendance gyms response.')

  if (!Array.isArray(data.gyms)) {
    throw new Error('Invalid attendance gyms response.')
  }

  return {
    gyms: data.gyms.map((rawGym) => {
      const gym = requireObject(rawGym, 'Invalid attendance gym response.')

      if (
        typeof gym.id !== 'string'
        || !attendanceIdPattern.test(gym.id)
      ) {
        throw new Error('Invalid attendance gym response.')
      }

      return {
        id: gym.id,
        name: requireString(gym.name, 'Invalid attendance gym response.'),
      }
    }),
  }
}

export const mapAttendanceSummaryResponse = (response) => {
  const data = requireApiData(response, 'Invalid attendance summary response.')

  if (
    typeof data.startDate !== 'string'
    || !datePattern.test(data.startDate)
    || typeof data.endDate !== 'string'
    || !datePattern.test(data.endDate)
    || !Array.isArray(data.daily)
  ) {
    throw new Error('Invalid attendance summary response.')
  }

  return {
    startDate: data.startDate,
    endDate: data.endDate,
    total: requireCount(data.total, 'Invalid attendance summary response.'),
    checkedOut: requireCount(
      data.checkedOut,
      'Invalid attendance summary response.',
    ),
    currentlyCheckedIn: requireCount(
      data.currentlyCheckedIn,
      'Invalid attendance summary response.',
    ),
    daily: data.daily.map((rawDay) => {
      const day = requireObject(rawDay, 'Invalid daily attendance response.')

      if (typeof day.date !== 'string' || !datePattern.test(day.date)) {
        throw new Error('Invalid daily attendance response.')
      }

      return {
        date: day.date,
        total: requireCount(day.total, 'Invalid daily attendance response.'),
        checkedOut: requireCount(
          day.checkedOut,
          'Invalid daily attendance response.',
        ),
        currentlyCheckedIn: requireCount(
          day.currentlyCheckedIn,
          'Invalid daily attendance response.',
        ),
      }
    }),
  }
}

export const getAttendanceErrorMessage = (error, scope = 'list') => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to manage attendance.'
    case 404:
      return scope === 'detail'
        ? 'This attendance record was not found or is no longer available.'
        : error.message || 'The selected member or gym is unavailable.'
    case 409:
      return error.message || 'This attendance action conflicts with an existing record.'
    case 400:
    case 422:
      return error.message || 'Check the attendance filters and try again.'
    case 503:
      return 'Attendance is temporarily unavailable. Try again shortly.'
    default:
      return error?.message || 'Unable to load attendance. Please try again.'
  }
}
