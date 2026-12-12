const idPattern = /^[a-f\d]{24}$/i
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PROFILE_FIELDS = ['name', 'phone', 'profileImage']
const GYM_FIELDS = [
  'name',
  'description',
  'about',
  'logo',
  'coverImage',
  'contactInfo',
  'address',
  'socialLinks',
  'facilities',
]
const CONTACT_FIELDS = ['email', 'phone']
const ADDRESS_FIELDS = [
  'line1',
  'line2',
  'city',
  'state',
  'postalCode',
  'country',
]
const SOCIAL_FIELDS = ['website', 'facebook', 'instagram', 'youtube']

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

const requireNullableString = (value, message) => (
  value === null || value === undefined
    ? null
    : requireString(value, message)
)

const requireId = (value, message) => {
  const id = requireString(value, message)

  if (!idPattern.test(id)) {
    throw new Error(message)
  }

  return id
}

const requireApiData = (response, message) => {
  const envelope = requireObject(response, message)

  if (envelope.success !== true) {
    throw new Error(envelope.message || message)
  }

  return requireObject(envelope.data, message)
}

const copyKnownFields = (source, fields) => {
  const result = {}

  fields.forEach((field) => {
    if (Object.hasOwn(source, field)) {
      result[field] = source[field]
    }
  })

  return result
}

const mapProfile = (rawProfile) => {
  const profile = requireObject(rawProfile, 'Invalid owner profile response.')
  const email = requireString(
    profile.email,
    'Invalid owner profile response.',
  )

  if (!emailPattern.test(email)) {
    throw new Error('Invalid owner profile response.')
  }

  return {
    id: requireId(profile.id, 'Invalid owner profile response.'),
    name: requireString(profile.name, 'Invalid owner profile response.'),
    email,
    phone: requireNullableString(
      profile.phone,
      'Invalid owner profile response.',
    ),
    profileImage: requireNullableString(
      profile.profileImage,
      'Invalid owner profile response.',
    ),
  }
}

const mapGymChoice = (rawGym) => {
  const gym = requireObject(rawGym, 'Invalid gym choice response.')

  return {
    id: requireId(gym.id, 'Invalid gym choice response.'),
    name: requireString(gym.name, 'Invalid gym choice response.'),
  }
}

const mapGym = (rawGym) => {
  const gym = requireObject(rawGym, 'Invalid gym settings response.')
  const contactInfo = requireObject(
    gym.contactInfo,
    'Invalid gym settings response.',
  )
  const address = requireObject(gym.address, 'Invalid gym settings response.')
  const socialLinks = requireObject(
    gym.socialLinks,
    'Invalid gym settings response.',
  )

  if (!Array.isArray(gym.facilities)) {
    throw new Error('Invalid gym settings response.')
  }

  return {
    id: requireId(gym.id, 'Invalid gym settings response.'),
    name: requireString(gym.name, 'Invalid gym settings response.'),
    description: requireNullableString(
      gym.description,
      'Invalid gym settings response.',
    ),
    about: requireNullableString(gym.about, 'Invalid gym settings response.'),
    logo: requireNullableString(gym.logo, 'Invalid gym settings response.'),
    coverImage: requireNullableString(
      gym.coverImage,
      'Invalid gym settings response.',
    ),
    contactInfo: {
      email: requireNullableString(
        contactInfo.email,
        'Invalid gym settings response.',
      ),
      phone: requireNullableString(
        contactInfo.phone,
        'Invalid gym settings response.',
      ),
    },
    address: {
      line1: requireString(address.line1, 'Invalid gym settings response.'),
      line2: requireNullableString(
        address.line2,
        'Invalid gym settings response.',
      ),
      city: requireString(address.city, 'Invalid gym settings response.'),
      state: requireString(address.state, 'Invalid gym settings response.'),
      postalCode: requireString(
        address.postalCode,
        'Invalid gym settings response.',
      ),
      country: requireString(address.country, 'Invalid gym settings response.'),
    },
    socialLinks: {
      website: requireNullableString(
        socialLinks.website,
        'Invalid gym settings response.',
      ),
      facebook: requireNullableString(
        socialLinks.facebook,
        'Invalid gym settings response.',
      ),
      instagram: requireNullableString(
        socialLinks.instagram,
        'Invalid gym settings response.',
      ),
      youtube: requireNullableString(
        socialLinks.youtube,
        'Invalid gym settings response.',
      ),
    },
    facilities: gym.facilities.map((facility) =>
      requireString(facility, 'Invalid gym settings response.')
    ),
  }
}

export const SETTINGS_API_PATH = '/settings'

export const buildGymSettingsPath = (gymId) => {
  if (typeof gymId !== 'string' || !idPattern.test(gymId)) {
    throw new Error('Select a valid gym.')
  }

  return `${SETTINGS_API_PATH}/gyms/${encodeURIComponent(gymId)}`
}

export const buildOwnerProfilePayload = (fields = {}) => (
  copyKnownFields(fields, PROFILE_FIELDS)
)

export const buildGymSettingsPayload = (fields = {}) => {
  const payload = copyKnownFields(fields, [
    'name',
    'description',
    'about',
    'logo',
    'coverImage',
    'facilities',
  ])

  if (fields.contactInfo && typeof fields.contactInfo === 'object') {
    payload.contactInfo = copyKnownFields(fields.contactInfo, CONTACT_FIELDS)
  }

  if (fields.address && typeof fields.address === 'object') {
    payload.address = copyKnownFields(fields.address, ADDRESS_FIELDS)
  }

  if (fields.socialLinks && typeof fields.socialLinks === 'object') {
    payload.socialLinks = copyKnownFields(fields.socialLinks, SOCIAL_FIELDS)
  }

  return payload
}

export const mapSettingsOverviewResponse = (response) => {
  const data = requireApiData(response, 'Invalid settings response.')

  if (!Array.isArray(data.gyms)) {
    throw new Error('Invalid settings response.')
  }

  return {
    profile: mapProfile(data.profile),
    gyms: data.gyms.map(mapGymChoice),
  }
}

export const mapOwnerProfileResponse = (response) => {
  const data = requireApiData(response, 'Invalid owner profile response.')

  return { profile: mapProfile(data.profile) }
}

export const mapGymSettingsResponse = (response) => {
  const data = requireApiData(response, 'Invalid gym settings response.')

  return { gym: mapGym(data.gym) }
}

export const getSettingsErrorMessage = (error, scope = 'gym') => {
  switch (error?.statusCode) {
    case 401:
      return 'Your session has expired. Sign in again to continue.'
    case 403:
      return 'Your account does not have permission to manage settings.'
    case 404:
      return scope === 'gym'
        ? 'This gym was not found or is no longer available to your account.'
        : 'The owner profile could not be found.'
    case 400:
    case 422:
      return error.message || 'Check the settings fields and try again.'
    case 409:
      return error.message || 'These settings conflict with an existing gym.'
    case 503:
      return 'Settings are temporarily unavailable. Try again shortly.'
    default:
      return error?.message || 'Unable to load settings. Please try again.'
  }
}

export const getSettingsFieldErrors = (error) => {
  const allowedFields = new Set([
    ...PROFILE_FIELDS,
    ...GYM_FIELDS,
    ...CONTACT_FIELDS.map((field) => `contactInfo.${field}`),
    ...ADDRESS_FIELDS.map((field) => `address.${field}`),
    ...SOCIAL_FIELDS.map((field) => `socialLinks.${field}`),
    'facilities',
  ])
  const fieldErrors = {}

  if (!Array.isArray(error?.errors)) {
    return fieldErrors
  }

  error.errors.forEach((item) => {
    if (
      typeof item?.field === 'string'
      && typeof item.message === 'string'
      && allowedFields.has(item.field)
    ) {
      fieldErrors[item.field] = item.message
    }
  })

  return fieldErrors
}
