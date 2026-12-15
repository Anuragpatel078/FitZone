const idPattern = /^[a-f\d]{24}$/i
export const CMS_API_PATH = '/cms'
export const PUBLIC_WEBSITE_API_PATH = '/public/website'
export const PUBLIC_TRAINERS_API_PATH = '/public/trainers'

const requireObject = (value, message) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(message)
  }

  return value
}

const requireData = (response, message) => {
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

const requireId = (value, message) => {
  const id = requireString(value, message)

  if (!idPattern.test(id)) {
    throw new Error(message)
  }

  return id
}

const mapGymChoice = (rawGym) => {
  const gym = requireObject(rawGym, 'Invalid CMS gym response.')

  return {
    id: requireId(gym.id, 'Invalid CMS gym response.'),
    name: requireString(gym.name, 'Invalid CMS gym response.'),
  }
}

const mapAbout = (rawAbout) => {
  const about = requireObject(rawAbout, 'Invalid CMS About content.')

  return {
    headline: requireString(about.headline, 'Invalid CMS About content.'),
    introduction: requireString(about.introduction, 'Invalid CMS About content.'),
    description: requireString(about.description, 'Invalid CMS About content.'),
    mission: requireString(about.mission, 'Invalid CMS About content.'),
    imageUrl: about.imageUrl === null
      ? null
      : requireString(about.imageUrl, 'Invalid CMS About content.'),
  }
}

const mapPublicContact = (rawContact) => {
  const contact = requireObject(rawContact, 'Invalid public contact details.')
  const address = requireObject(
    contact.address,
    'Invalid public contact details.',
  )

  return {
    email: contact.email === null
      ? null
      : requireString(contact.email, 'Invalid public contact details.'),
    phone: contact.phone === null
      ? null
      : requireString(contact.phone, 'Invalid public contact details.'),
    address: {
      line1: requireString(address.line1, 'Invalid public contact details.'),
      line2: requireString(address.line2, 'Invalid public contact details.'),
      city: requireString(address.city, 'Invalid public contact details.'),
      state: requireString(address.state, 'Invalid public contact details.'),
      postalCode: requireString(
        address.postalCode,
        'Invalid public contact details.',
      ),
      country: requireString(address.country, 'Invalid public contact details.'),
    },
  }
}

const mapFacilities = (rawFacilities) => {
  if (!Array.isArray(rawFacilities)) {
    throw new Error('Invalid CMS facilities content.')
  }

  return rawFacilities.map((rawFacility) => {
    const facility = requireObject(rawFacility, 'Invalid CMS facility.')
    const id = facility.id === null
      ? null
      : requireId(facility.id, 'Invalid CMS facility.')

    if (!Number.isSafeInteger(facility.displayOrder) || facility.displayOrder < 0) {
      throw new Error('Invalid CMS facility.')
    }

    return {
      id,
      title: requireString(facility.title, 'Invalid CMS facility.'),
      description: requireString(facility.description, 'Invalid CMS facility.'),
      imageUrl: facility.imageUrl === null
        ? null
        : requireString(facility.imageUrl, 'Invalid CMS facility.'),
      displayOrder: facility.displayOrder,
    }
  })
}

const mapSection = (rawSection, mapContent, message) => {
  const section = requireObject(rawSection, message)

  if (
    !['draft', 'published'].includes(section.status)
    || typeof section.hasUnpublishedChanges !== 'boolean'
  ) {
    throw new Error(message)
  }

  return {
    status: section.status,
    hasUnpublishedChanges: section.hasUnpublishedChanges,
    publishedAt: section.publishedAt ?? null,
    draft: mapContent(section.draft),
    published: section.published === null
      ? null
      : mapContent(section.published),
  }
}

export const buildCmsGymPath = (gymId) =>
  `${CMS_API_PATH}/gyms/${encodeURIComponent(gymId)}`

export const buildCmsSectionPath = (gymId, section) =>
  `${buildCmsGymPath(gymId)}/${section}`

export const buildCmsListPath = (gymId, section, { page = 1, limit = 20 } = {}) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  return `${buildCmsSectionPath(gymId, section)}?${params.toString()}`
}

export const buildCmsPublicationPath = (gymId, section, itemId) =>
  `${buildCmsSectionPath(gymId, `${section}/${encodeURIComponent(itemId)}/publication`)}`

export const mapCmsGymsResponse = (response) => {
  const data = requireData(response, 'Invalid CMS gyms response.')

  if (!Array.isArray(data.gyms)) {
    throw new Error('Invalid CMS gyms response.')
  }

  return data.gyms.map(mapGymChoice)
}

export const mapCmsResponse = (response) => {
  const data = requireData(response, 'Invalid CMS response.')
  const gym = mapGymChoice(data.gym)
  const sections = requireObject(data.sections, 'Invalid CMS response.')

  return {
    gym,
    sections: {
      about: mapSection(sections.about, mapAbout, 'Invalid CMS About section.'),
      facilities: mapSection(
        sections.facilities,
        mapFacilities,
        'Invalid CMS facilities section.',
      ),
    },
  }
}

const mapTrainer = (rawTrainer) => {
  const trainer = requireObject(rawTrainer, 'Invalid CMS trainer response.')

  if (
    !Number.isSafeInteger(trainer.experience)
    || trainer.experience < 0
    || typeof trainer.isActive !== 'boolean'
    || typeof trainer.isPublished !== 'boolean'
  ) {
    throw new Error('Invalid CMS trainer response.')
  }

  return {
    id: requireId(trainer.id, 'Invalid CMS trainer response.'),
    name: requireString(trainer.name, 'Invalid CMS trainer response.'),
    specialization: requireString(
      trainer.specialization,
      'Invalid CMS trainer response.',
    ),
    experience: trainer.experience,
    bio: trainer.bio ?? null,
    profileImage: trainer.profileImage ?? null,
    availability: trainer.availability ?? null,
    isActive: trainer.isActive,
    isPublished: trainer.isPublished,
  }
}

const mapPublicTrainer = (rawTrainer) => {
  const trainer = requireObject(rawTrainer, 'Invalid public trainer response.')
  const experience = trainer.experience

  if (!Number.isSafeInteger(experience) || experience < 0) {
    throw new Error('Invalid public trainer response.')
  }

  return {
    id: requireId(trainer.id, 'Invalid public trainer response.'),
    name: requireString(trainer.name, 'Invalid public trainer response.'),
    specialization: requireString(
      trainer.specialization,
      'Invalid public trainer response.',
    ),
    experience,
    bio: trainer.bio ?? null,
    profileImage: trainer.profileImage ?? null,
    availability: trainer.availability ?? null,
  }
}

const mapPlan = (rawPlan) => {
  const plan = requireObject(rawPlan, 'Invalid CMS plan response.')

  if (
    !Number.isFinite(plan.price)
    || !Number.isSafeInteger(plan.duration)
    || !Array.isArray(plan.features)
    || typeof plan.isActive !== 'boolean'
    || typeof plan.isPublished !== 'boolean'
  ) {
    throw new Error('Invalid CMS plan response.')
  }

  return {
    id: requireId(plan.id, 'Invalid CMS plan response.'),
    name: requireString(plan.name, 'Invalid CMS plan response.'),
    price: plan.price,
    duration: plan.duration,
    isActive: plan.isActive,
    isPublished: plan.isPublished,
  }
}

const mapPaginatedItems = (data, itemKey, mapper, message) => {
  const pagination = requireObject(data.pagination, message)

  if (
    !Array.isArray(data[itemKey])
    || !Number.isInteger(pagination.page)
    || !Number.isInteger(pagination.limit)
    || !Number.isInteger(pagination.total)
    || !Number.isInteger(pagination.totalPages)
  ) {
    throw new Error(message)
  }

  return {
    [itemKey]: data[itemKey].map(mapper),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: pagination.totalPages,
    },
  }
}

export const mapCmsTrainersResponse = (response) => mapPaginatedItems(
  requireData(response, 'Invalid CMS trainers response.'),
  'trainers',
  mapTrainer,
  'Invalid CMS trainers response.',
)

export const mapCmsPlansResponse = (response) => mapPaginatedItems(
  requireData(response, 'Invalid CMS plans response.'),
  'plans',
  mapPlan,
  'Invalid CMS plans response.',
)

export const mapPublicWebsiteResponse = (response) => {
  const data = requireData(response, 'Invalid public website response.')
  const about = data.about === null ? null : mapAbout(data.about)

  return {
    gymName: data.gymName === null
      ? null
      : requireString(data.gymName, 'Invalid public website response.'),
    contact: data.contact === null || data.contact === undefined
      ? null
      : mapPublicContact(data.contact),
    about,
    facilities: mapFacilities(data.facilities),
  }
}

export const mapPublicTrainersResponse = (response) => {
  const data = requireData(response, 'Invalid public trainers response.')

  if (!Array.isArray(data.trainers)) {
    throw new Error('Invalid public trainers response.')
  }

  return data.trainers.map(mapPublicTrainer)
}

export const getCmsErrorMessage = (error) => {
  if (error?.statusCode === 401 || error?.statusCode === 403) {
    return 'You do not have permission to manage this website content.'
  }

  if (error?.statusCode === 404) {
    return 'The selected gym or CMS item could not be found.'
  }

  return error?.message || 'Website content could not be loaded. Please try again.'
}
