const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]*$/

export const normalizePhoneNumber = (value) => {
  if (typeof value !== 'string') {
    return null
  }

  const phone = value.trim().replace(/[ \t]+/g, ' ')
  const digitCount = phone.replace(/\D/g, '').length

  if (
    phone.length > 20
    || !PHONE_PATTERN.test(phone)
    || digitCount < 7
    || digitCount > 15
  ) {
    return null
  }

  return phone
}

export const isValidPhoneNumber = (value) =>
  normalizePhoneNumber(value) !== null
