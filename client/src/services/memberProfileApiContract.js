const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const PROFILE_FIELDS = new Set(['name', 'phone', 'profileImage'])
const PASSWORD_FIELDS = new Set(['currentPassword', 'newPassword'])
const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]*$/
const MAX_PROFILE_IMAGE_URL_LENGTH = 2048

const hasControlCharacters = (value) => {
  for (const character of value) {
    const code = character.charCodeAt(0)
    if (code <= 31 || code === 127) {
      return true
    }
  }

  return false
}

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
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

const requireApiEnvelope = (response, message) => {
  const envelope = requireObject(response, message)

  if (envelope.success !== true) {
    throw new Error(envelope.message || message)
  }

  return envelope
}

const assertAllowedFields = (fields, allowedFields, message) => {
  const unsupportedFields = Object.keys(fields).filter(
    (field) => !allowedFields.has(field),
  )

  if (unsupportedFields.length > 0) {
    throw new Error(message)
  }
}

const normalizeName = (value) => {
  if (typeof value !== 'string') {
    throw new Error('Name must be a string.')
  }

  const name = value.trim()

  if (
    !name
    || name.length > 100
    || hasControlCharacters(name)
  ) {
    throw new Error('Name must be between 1 and 100 characters.')
  }

  return name
}

const normalizePhone = (value) => {
  if (value === null || (typeof value === 'string' && !value.trim())) {
    return null
  }

  if (typeof value !== 'string') {
    throw new Error('Phone must be a string or empty.')
  }

  const phone = value.trim()
  const digitCount = phone.replace(/\D/g, '').length

  if (
    phone.length > 20
    || !PHONE_PATTERN.test(phone)
    || digitCount < 7
    || digitCount > 15
  ) {
    throw new Error('Enter a valid phone number with 7 to 15 digits.')
  }

  return phone
}

const normalizeProfileImage = (value) => {
  if (value === null || (typeof value === 'string' && !value.trim())) {
    return null
  }

  if (
    typeof value !== 'string'
    || value.trim().length > MAX_PROFILE_IMAGE_URL_LENGTH
    || hasControlCharacters(value)
  ) {
    throw new Error('Profile image must be a valid HTTPS URL, a root-relative path, or empty.')
  }

  const imageUrl = value.trim()

  if (
    imageUrl.startsWith('/uploads/')
    && !imageUrl.includes('\\')
    && !imageUrl.split('/').some((segment) => segment === '.' || segment === '..')
  ) {
    return imageUrl
  }

  if (imageUrl.startsWith('/')) {
    throw new Error('Profile image must be a valid HTTPS URL or a legacy /uploads path.')
  }

  let url
  try {
    url = new URL(imageUrl)
  } catch {
    throw new Error('Profile image must be a valid HTTPS URL, a root-relative path, or empty.')
  }

  if (
    url.protocol !== 'https:'
    || !url.hostname
    || url.username
    || url.password
  ) {
    throw new Error('Profile image must be a valid HTTPS URL, a root-relative path, or empty.')
  }

  return imageUrl
}

export const MEMBER_PROFILE_API_PATH = '/member/profile'
export const MEMBER_CHANGE_PASSWORD_API_PATH = '/member/change-password'

export const buildMemberProfileUpdatePayload = (fields) => {
  const profileFields = requireObject(
    fields,
    'Provide valid profile fields.',
  )
  assertAllowedFields(
    profileFields,
    PROFILE_FIELDS,
    'Only name, phone, and profile image can be changed.',
  )

  const payload = {}
  if (Object.hasOwn(profileFields, 'name')) {
    payload.name = normalizeName(profileFields.name)
  }
  if (Object.hasOwn(profileFields, 'phone')) {
    payload.phone = normalizePhone(profileFields.phone)
  }
  if (Object.hasOwn(profileFields, 'profileImage')) {
    payload.profileImage = normalizeProfileImage(profileFields.profileImage)
  }

  if (Object.keys(payload).length === 0) {
    throw new Error('Change at least one profile field before saving.')
  }

  return payload
}

export const buildMemberPasswordChangePayload = (fields) => {
  const passwordFields = requireObject(
    fields,
    'Provide valid password fields.',
  )
  assertAllowedFields(
    passwordFields,
    PASSWORD_FIELDS,
    'Only current and new password values are supported.',
  )

  if (
    typeof passwordFields.currentPassword !== 'string'
    || !passwordFields.currentPassword
    || typeof passwordFields.newPassword !== 'string'
    || !passwordFields.newPassword
  ) {
    throw new Error('Current password and new password are required.')
  }

  return {
    currentPassword: passwordFields.currentPassword,
    newPassword: passwordFields.newPassword,
  }
}

export const mapMemberProfileResponse = (response) => {
  const envelope = requireApiEnvelope(
    response,
    'Invalid member profile response.',
  )
  const data = requireObject(envelope.data, 'Invalid member profile response.')
  const profile = requireObject(data.profile, 'Invalid member profile response.')

  if (
    typeof profile.id !== 'string'
    || !OBJECT_ID_PATTERN.test(profile.id)
  ) {
    throw new Error('Invalid member profile response.')
  }

  return {
    profile: {
      id: profile.id,
      name: requireString(profile.name, 'Invalid member profile response.'),
      email: requireString(profile.email, 'Invalid member profile response.'),
      phone: profile.phone === null
        ? null
        : requireNullableString(
          profile.phone,
          'Invalid member profile response.',
        ),
      profileImage: profile.profileImage === null
        ? null
        : requireNullableString(
          profile.profileImage,
          'Invalid member profile response.',
        ),
    },
  }
}

export const mapMemberPasswordChangeResponse = (response) => {
  const envelope = requireApiEnvelope(
    response,
    'Invalid password change response.',
  )

  if (envelope.data !== null) {
    throw new Error('Invalid password change response.')
  }

  return {
    message: requireString(
      envelope.message,
      'Invalid password change response.',
    ),
  }
}

export const getMemberProfileErrorMessage = (error, action = 'profile') => {
  switch (error?.statusCode) {
    case 400:
      return error.message || 'Check the highlighted fields and try again.'
    case 401:
      if (
        action === 'password'
        && error.message === 'Current password is incorrect.'
      ) {
        return error.message
      }

      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to change these settings.'
    case 409:
      return error.message || 'This update conflicts with your account state.'
    case 503:
      return 'Account services are temporarily unavailable. Try again shortly.'
    default:
      if (error?.statusCode >= 500) {
        return `Unable to update your ${action} right now. Please try again.`
      }

      return error?.message
        || `Unable to load your ${action}. Please try again.`
  }
}
