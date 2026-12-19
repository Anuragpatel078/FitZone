const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const MAX_RANGE_DAYS = 366
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const membershipStatuses = new Set(["active", "upcoming", "expired", "pending", "cancelled"])
const paymentStatuses = new Set(["pending", "completed", "failed", "refunded"])

const requireObject = (value, message) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireString = (value, message) => {
  if (typeof value !== "string" || !value.trim()) {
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

  const parsed = new Date(`${date}T00:00:00.000Z`)

  if (
    Number.isNaN(parsed.getTime())
    || parsed.toISOString().slice(0, 10) !== date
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
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(message)
  }

  return value
}

const requireApiData = (response) => {
  const envelope = requireObject(response, "Invalid dashboard response.")

  if (envelope.success !== true) {
    throw new Error(envelope.message || "Invalid dashboard response.")
  }

  return requireObject(envelope.data, "Invalid dashboard response.")
}

const mapGym = (rawGym) => {
  const gym = requireObject(rawGym, "Invalid dashboard gym response.")

  if (
    typeof gym.id !== "string"
    || !OBJECT_ID_PATTERN.test(gym.id)
  ) {
    throw new Error("Invalid dashboard gym response.")
  }

  return {
    id: gym.id,
    name: requireString(gym.name, "Invalid dashboard gym response."),
  }
}

const mapRecentMember = (rawMember) => {
  const member = requireObject(
    rawMember,
    "Invalid dashboard member response.",
  )

  if (
    typeof member.id !== "string"
    || !OBJECT_ID_PATTERN.test(member.id)
    || !membershipStatuses.has(member.membershipStatus)
  ) {
    throw new Error("Invalid dashboard member response.")
  }

  return {
    id: member.id,
    name: requireString(member.name, "Invalid dashboard member response."),
    email: requireString(member.email, "Invalid dashboard member response."),
    membershipStatus: member.membershipStatus,
    startDate: requireTimestamp(
      member.startDate,
      "Invalid dashboard member response.",
    ),
    endDate: requireTimestamp(
      member.endDate,
      "Invalid dashboard member response.",
    ),
    planName: member.planName === null
      ? null
      : requireNullableString(
        member.planName,
        "Invalid dashboard member response.",
      ),
    createdAt: requireTimestamp(
      member.createdAt,
      "Invalid dashboard member response.",
    ),
    gymName: member.gymName === null
      ? null
      : requireNullableString(
        member.gymName,
        "Invalid dashboard member response.",
      ),
  }
}

const mapRecentPayment = (rawPayment) => {
  const payment = requireObject(
    rawPayment,
    "Invalid dashboard payment response.",
  )

  if (
    typeof payment.id !== "string"
    || !OBJECT_ID_PATTERN.test(payment.id)
    || !paymentStatuses.has(payment.status)
    || typeof payment.currency !== "string"
    || !/^[A-Z]{3}$/.test(payment.currency)
  ) {
    throw new Error("Invalid dashboard payment response.")
  }

  return {
    id: payment.id,
    amount: requireAmount(
      payment.amount,
      "Invalid dashboard payment response.",
    ),
    currency: payment.currency,
    status: payment.status,
    memberName: payment.memberName === null
      ? null
      : requireNullableString(
        payment.memberName,
        "Invalid dashboard payment response.",
      ),
    planName: payment.planName === null
      ? null
      : requireNullableString(
        payment.planName,
        "Invalid dashboard payment response.",
      ),
    createdAt: requireTimestamp(
      payment.createdAt,
      "Invalid dashboard payment response.",
    ),
    updatedAt: requireTimestamp(
      payment.updatedAt,
      "Invalid dashboard payment response.",
    ),
    gymName: payment.gymName === null
      ? null
      : requireNullableString(
        payment.gymName,
        "Invalid dashboard payment response.",
      ),
  }
}

const mapRecentAttendance = (rawAttendance) => {
  const attendance = requireObject(
    rawAttendance,
    "Invalid dashboard attendance response.",
  )

  if (
    typeof attendance.id !== "string"
    || !OBJECT_ID_PATTERN.test(attendance.id)
    || !["QR", "manual"].includes(attendance.method)
  ) {
    throw new Error("Invalid dashboard attendance response.")
  }

  return {
    id: attendance.id,
    memberName: attendance.memberName === null
      ? null
      : requireNullableString(
        attendance.memberName,
        "Invalid dashboard attendance response.",
      ),
    checkIn: requireTimestamp(
      attendance.checkIn,
      "Invalid dashboard attendance response.",
    ),
    checkOut: attendance.checkOut === null
      ? null
      : requireTimestamp(
        attendance.checkOut,
        "Invalid dashboard attendance response.",
      ),
    method: attendance.method,
    gymName: attendance.gymName === null
      ? null
      : requireNullableString(
        attendance.gymName,
        "Invalid dashboard attendance response.",
      ),
  }
}

const mapActivity = (rawActivity) => {
  const activity = requireObject(
    rawActivity,
    "Invalid dashboard activity response.",
  )

  if (
    typeof activity.id !== "string"
    || !["membership", "payment", "attendance"].includes(activity.type)
  ) {
    throw new Error("Invalid dashboard activity response.")
  }

  return {
    id: activity.id,
    type: activity.type,
    title: requireString(
      activity.title,
      "Invalid dashboard activity response.",
    ),
    detail: typeof activity.detail === "string" ? activity.detail : "",
    status: requireString(
      activity.status,
      "Invalid dashboard activity response.",
    ),
    occurredAt: requireTimestamp(
      activity.occurredAt,
      "Invalid dashboard activity response.",
    ),
  }
}

export const DASHBOARD_OVERVIEW_API_PATH = "/dashboard/overview"

export const buildDashboardParams = ({
  gymId,
  startDate,
  endDate,
} = {}) => {
  if (
    typeof startDate !== "string"
    || !DATE_PATTERN.test(startDate)
    || typeof endDate !== "string"
    || !DATE_PATTERN.test(endDate)
  ) {
    throw new Error("Choose valid UTC start and end dates.")
  }

  const start = new Date(`${startDate}T00:00:00.000Z`)
  const end = new Date(`${endDate}T00:00:00.000Z`)
  const rangeDays =
    (end.getTime() - start.getTime()) / DAY_IN_MILLISECONDS + 1

  if (
    Number.isNaN(start.getTime())
    || Number.isNaN(end.getTime())
    || start.toISOString().slice(0, 10) !== startDate
    || end.toISOString().slice(0, 10) !== endDate
    || rangeDays < 1
  ) {
    throw new Error("The dashboard date range is invalid.")
  }

  if (rangeDays > MAX_RANGE_DAYS) {
    throw new Error("Choose a date range of 366 days or fewer.")
  }

  if (gymId !== undefined && gymId !== "" && (
    typeof gymId !== "string"
    || !OBJECT_ID_PATTERN.test(gymId)
  )) {
    throw new Error("Choose a valid gym.")
  }

  return {
    ...(gymId ? { gymId } : {}),
    startDate,
    endDate,
  }
}

export const mapDashboardOverviewResponse = (response) => {
  const data = requireApiData(response)
  const scope = requireObject(data.scope, "Invalid dashboard scope response.")
  const period = requireObject(data.period, "Invalid dashboard period response.")
  const summary = requireObject(
    data.summary,
    "Invalid dashboard summary response.",
  )

  if (
    !Array.isArray(data.gyms)
    || !Array.isArray(data.recentMembers)
    || !Array.isArray(data.recentPayments)
    || !Array.isArray(data.recentAttendance)
    || !Array.isArray(data.recentActivity)
    || period.timeZone !== "UTC"
    || period.endInclusive !== true
    || period.revenueDateBasis !== "payment.updatedAt"
  ) {
    throw new Error("Invalid dashboard response.")
  }

  const gyms = data.gyms.map(mapGym)
  const gymId = scope.gymId

  if (
    gymId !== null
    && (
      typeof gymId !== "string"
      || !OBJECT_ID_PATTERN.test(gymId)
      || !gyms.some((gym) => gym.id === gymId)
    )
  ) {
    throw new Error("Invalid dashboard scope response.")
  }

  const startDate = requireDate(
    period.startDate,
    "Invalid dashboard period response.",
  )
  const endDate = requireDate(
    period.endDate,
    "Invalid dashboard period response.",
  )
  buildDashboardParams({ startDate, endDate })

  const completedRevenue = summary.completedRevenue

  if (!Array.isArray(completedRevenue)) {
    throw new Error("Invalid dashboard revenue response.")
  }

  const revenue = completedRevenue.map((rawRevenue) => {
    const item = requireObject(rawRevenue, "Invalid dashboard revenue response.")

    if (
      typeof item.currency !== "string"
      || !/^[A-Z]{3}$/.test(item.currency)
    ) {
      throw new Error("Invalid dashboard revenue response.")
    }

    return {
      currency: item.currency,
      amount: requireAmount(
        item.amount,
        "Invalid dashboard revenue response.",
      ),
      paymentCount: requireCount(
        item.paymentCount,
        "Invalid dashboard revenue response.",
      ),
    }
  })

  if (new Set(revenue.map((item) => item.currency)).size !== revenue.length) {
    throw new Error("Invalid dashboard revenue response.")
  }

  const attendanceToday = requireObject(
    summary.attendanceToday,
    "Invalid dashboard attendance summary response.",
  )
  const attendance = {
    date: requireDate(
      attendanceToday.date,
      "Invalid dashboard attendance summary response.",
    ),
    total: requireCount(
      attendanceToday.total,
      "Invalid dashboard attendance summary response.",
    ),
    checkedOut: requireCount(
      attendanceToday.checkedOut,
      "Invalid dashboard attendance summary response.",
    ),
    currentlyCheckedIn: requireCount(
      attendanceToday.currentlyCheckedIn,
      "Invalid dashboard attendance summary response.",
    ),
  }

  if (
    attendance.checkedOut > attendance.total
    || attendance.currentlyCheckedIn !== attendance.total - attendance.checkedOut
  ) {
    throw new Error("Invalid dashboard attendance summary response.")
  }

  return {
    gyms,
    scope: {
      gymId,
      name: requireString(scope.name, "Invalid dashboard scope response."),
    },
    period: {
      startDate,
      endDate,
      timeZone: "UTC",
      endInclusive: true,
      revenueDateBasis: "payment.updatedAt",
    },
    summary: {
      totalMembers: requireCount(
        summary.totalMembers,
        "Invalid dashboard summary response.",
      ),
      activeMemberships: requireCount(
        summary.activeMemberships,
        "Invalid dashboard summary response.",
      ),
      expiringMemberships: requireCount(
        summary.expiringMemberships,
        "Invalid dashboard summary response.",
      ),
      completedRevenue: revenue,
      attendanceToday: attendance,
    },
    recentMembers: data.recentMembers.map(mapRecentMember),
    recentPayments: data.recentPayments.map(mapRecentPayment),
    recentAttendance: data.recentAttendance.map(mapRecentAttendance),
    recentActivity: data.recentActivity.map(mapActivity),
  }
}

export const getDashboardErrorMessage = (error) => {
  switch (error?.statusCode) {
    case 401:
      return "Your session has expired. Sign in again to continue."
    case 403:
      return "Your account does not have permission to view this dashboard."
    case 400:
    case 404:
      return error.message || "Check the dashboard filters and try again."
    case 503:
      return "Dashboard data is temporarily unavailable. Try again shortly."
    default:
      return error?.message || "Unable to load the dashboard. Please try again."
  }
}
