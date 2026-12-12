const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const MAX_RANGE_DAYS = 366

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireString = (value, message) => {
  if (typeof value !== 'string') {
    throw new Error(message)
  }

  return value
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

const requireApiData = (response) => {
  const envelope = requireObject(response, 'Invalid reports response.')

  if (envelope.success !== true) {
    throw new Error(envelope.message || 'Invalid reports response.')
  }

  return requireObject(envelope.data, 'Invalid reports response.')
}

const mapDailyRevenue = (rawDaily) => {
  if (!Array.isArray(rawDaily)) {
    throw new Error('Invalid reports revenue response.')
  }

  return rawDaily.map((rawDay) => {
    const day = requireObject(rawDay, 'Invalid reports revenue response.')

    return {
      date: requireDate(day.date, 'Invalid reports revenue response.'),
      amount: requireAmount(day.amount, 'Invalid reports revenue response.'),
      paymentCount: requireCount(
        day.paymentCount,
        'Invalid reports revenue response.',
      ),
    }
  })
}

export const REPORTS_API_PATH = '/reports'

export const buildReportsParams = ({ startDate, endDate } = {}) => {
  const normalizedStart = requireDate(
    startDate,
    'Choose a valid UTC start date.',
  )
  const normalizedEnd = requireDate(
    endDate,
    'Choose a valid UTC end date.',
  )
  const startTimestamp = Date.parse(`${normalizedStart}T00:00:00.000Z`)
  const endTimestamp = Date.parse(`${normalizedEnd}T00:00:00.000Z`)
  const rangeDays = (endTimestamp - startTimestamp) / DAY_IN_MILLISECONDS + 1

  if (rangeDays < 1) {
    throw new Error('The start date must be on or before the end date.')
  }

  if (rangeDays > MAX_RANGE_DAYS) {
    throw new Error('Choose a date range of 366 days or fewer.')
  }

  return { startDate: normalizedStart, endDate: normalizedEnd }
}

export const mapReportsResponse = (response) => {
  const data = requireApiData(response)
  const period = requireObject(data.period, 'Invalid reports period response.')
  const revenue = requireObject(
    data.revenue,
    'Invalid reports revenue response.',
  )
  const memberships = requireObject(
    data.memberships,
    'Invalid reports membership response.',
  )
  const attendance = requireObject(
    data.attendance,
    'Invalid reports attendance response.',
  )

  if (
    period.timeZone !== 'UTC'
    || period.endInclusive !== true
    || revenue.dateBasis !== 'payment.updatedAt'
    || memberships.activationDateBasis !== 'membership.updatedAt'
    || !Array.isArray(revenue.currencies)
    || !Array.isArray(memberships.daily)
    || !Array.isArray(attendance.daily)
  ) {
    throw new Error('Invalid reports response.')
  }

  const startDate = requireDate(
    period.startDate,
    'Invalid reports period response.',
  )
  const endDate = requireDate(
    period.endDate,
    'Invalid reports period response.',
  )
  buildReportsParams({ startDate, endDate })

  const currencies = revenue.currencies.map((rawCurrency) => {
    const currency = requireObject(
      rawCurrency,
      'Invalid reports revenue response.',
    )

    if (
      typeof currency.currency !== 'string'
      || !/^[A-Z]{3}$/.test(currency.currency)
    ) {
      throw new Error('Invalid reports revenue response.')
    }

    return {
      currency: currency.currency,
      amount: requireAmount(
        currency.amount,
        'Invalid reports revenue response.',
      ),
      paymentCount: requireCount(
        currency.paymentCount,
        'Invalid reports revenue response.',
      ),
      daily: mapDailyRevenue(currency.daily),
    }
  })

  const membershipDaily = memberships.daily.map((rawDay) => {
    const day = requireObject(rawDay, 'Invalid reports membership response.')

    return {
      date: requireDate(day.date, 'Invalid reports membership response.'),
      activated: requireCount(
        day.activated,
        'Invalid reports membership response.',
      ),
    }
  })
  const attendanceDaily = attendance.daily.map((rawDay) => {
    const day = requireObject(rawDay, 'Invalid reports attendance response.')
    const visits = requireCount(
      day.visits,
      'Invalid reports attendance response.',
    )
    const checkedOut = requireCount(
      day.checkedOut,
      'Invalid reports attendance response.',
    )
    const withoutCheckout = requireCount(
      day.withoutCheckout,
      'Invalid reports attendance response.',
    )

    if (checkedOut > visits || withoutCheckout !== visits - checkedOut) {
      throw new Error('Invalid reports attendance response.')
    }

    return {
      date: requireDate(day.date, 'Invalid reports attendance response.'),
      visits,
      checkedOut,
      withoutCheckout,
    }
  })

  const paymentCount = requireCount(
    revenue.paymentCount,
    'Invalid reports revenue response.',
  )
  const totalCurrencyPayments = currencies.reduce(
    (total, currency) => total + currency.paymentCount,
    0,
  )
  const totalMembershipActivations = membershipDaily.reduce(
    (total, day) => total + day.activated,
    0,
  )
  const totalAttendance = attendanceDaily.reduce(
    (total, day) => total + day.visits,
    0,
  )
  const totalCheckedOut = attendanceDaily.reduce(
    (total, day) => total + day.checkedOut,
    0,
  )

  if (
    paymentCount !== totalCurrencyPayments
    || requireCount(
      memberships.activated,
      'Invalid reports membership response.',
    ) !== totalMembershipActivations
    || requireCount(
      attendance.visits,
      'Invalid reports attendance response.',
    ) !== totalAttendance
    || requireCount(
      attendance.checkedOut,
      'Invalid reports attendance response.',
    ) !== totalCheckedOut
  ) {
    throw new Error('Invalid reports response.')
  }

  return {
    period: { startDate, endDate, timeZone: 'UTC', endInclusive: true },
    revenue: {
      dateBasis: 'payment.updatedAt',
      paymentCount,
      currencies,
    },
    memberships: {
      activationDateBasis: 'membership.updatedAt',
      activated: totalMembershipActivations,
      currentActive: requireCount(
        memberships.currentActive,
        'Invalid reports membership response.',
      ),
      expired: requireCount(
        memberships.expired,
        'Invalid reports membership response.',
      ),
      daily: membershipDaily,
    },
    attendance: {
      visits: totalAttendance,
      checkedOut: totalCheckedOut,
      daily: attendanceDaily,
    },
  }
}

export const getReportsErrorMessage = (error) => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to view reports.'
    case 400:
    case 422:
      return error.message || 'Check the date range and try again.'
    case 503:
      return 'Reports are temporarily unavailable. Try again shortly.'
    default:
      return error?.message || 'Unable to load reports. Please try again.'
  }
}
