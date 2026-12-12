import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildGymSettingsPath,
  buildGymSettingsPayload,
  buildOwnerProfilePayload,
  getSettingsErrorMessage,
  getSettingsFieldErrors,
  mapGymSettingsResponse,
  mapOwnerProfileResponse,
  mapSettingsOverviewResponse,
  SETTINGS_API_PATH,
} from './settingsApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const ownerId = '507f1f77bcf86cd799439011'
const gymId = '507f1f77bcf86cd799439012'

const ownerProfile = {
  id: ownerId,
  name: 'Owner Name',
  email: 'owner@example.com',
  phone: '+1 555 123 4567',
  profileImage: '/uploads/owner.webp',
  password: 'must-not-be-mapped',
  tokenVersion: 4,
}

const gymSettings = {
  id: gymId,
  name: 'FitZone Central',
  description: 'Strength and conditioning',
  about: 'A gym for all levels.',
  logo: 'https://cdn.example.com/logo.png',
  coverImage: '/uploads/cover.webp',
  contactInfo: {
    email: 'hello@example.com',
    phone: '+1 555 123 4567',
  },
  address: {
    line1: '100 Main Street',
    line2: null,
    city: 'Springfield',
    state: 'State',
    postalCode: '12345',
    country: 'United States',
  },
  socialLinks: {
    website: 'https://fitzone.example',
    facebook: null,
    instagram: null,
    youtube: null,
  },
  facilities: ['Weights', 'Pool'],
  owner: ownerId,
  internalNote: 'must-not-be-mapped',
}

test('builds safe settings endpoint paths and allowlisted write payloads', () => {
  assert.equal(SETTINGS_API_PATH, '/settings')
  assert.equal(
    buildGymSettingsPath(gymId),
    `/settings/gyms/${gymId}`,
  )
  assert.throws(() => buildGymSettingsPath('invalid'), /valid gym/)

  assert.deepEqual(
    buildOwnerProfilePayload({
      name: 'Owner Name',
      phone: null,
      profileImage: '/uploads/profile.webp',
      email: 'untrusted@example.com',
      password: 'untrusted',
      ownerId,
      role: 'owner',
    }),
    {
      name: 'Owner Name',
      phone: null,
      profileImage: '/uploads/profile.webp',
    },
  )

  assert.deepEqual(
    buildGymSettingsPayload({
      name: 'FitZone North',
      description: 'Movement',
      about: 'Friendly training club',
      logo: null,
      coverImage: '/uploads/cover.webp',
      contactInfo: {
        email: 'hello@example.com',
        phone: null,
        ownerId,
      },
      address: {
        line1: '1 Main Street',
        city: 'Springfield',
        owner: ownerId,
      },
      socialLinks: {
        website: 'https://fitzone.example',
        secretKey: 'not-allowed',
      },
      facilities: ['Weights'],
      owner: ownerId,
      openingHours: { monday: '09:00-17:00' },
    }),
    {
      name: 'FitZone North',
      description: 'Movement',
      about: 'Friendly training club',
      logo: null,
      coverImage: '/uploads/cover.webp',
      contactInfo: { email: 'hello@example.com', phone: null },
      address: { line1: '1 Main Street', city: 'Springfield' },
      socialLinks: { website: 'https://fitzone.example' },
      facilities: ['Weights'],
    },
  )
})

test('maps owner settings overview to safe fields and owner gym choices', () => {
  const result = mapSettingsOverviewResponse({
    success: true,
    data: {
      profile: ownerProfile,
      gyms: [{ id: gymId, name: 'FitZone Central', owner: ownerId }],
      internal: 'must-not-be-mapped',
    },
  })

  assert.deepEqual(result, {
    profile: {
      id: ownerId,
      name: 'Owner Name',
      email: 'owner@example.com',
      phone: '+1 555 123 4567',
      profileImage: '/uploads/owner.webp',
    },
    gyms: [{ id: gymId, name: 'FitZone Central' }],
  })
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
  assert.equal(JSON.stringify(result).includes('tokenVersion'), false)
})

test('maps gym settings and profile mutation responses without owner or internal fields', () => {
  const gymResult = mapGymSettingsResponse({
    success: true,
    data: { gym: gymSettings },
  })
  assert.deepEqual(gymResult.gym, {
    id: gymId,
    name: 'FitZone Central',
    description: 'Strength and conditioning',
    about: 'A gym for all levels.',
    logo: 'https://cdn.example.com/logo.png',
    coverImage: '/uploads/cover.webp',
    contactInfo: {
      email: 'hello@example.com',
      phone: '+1 555 123 4567',
    },
    address: {
      line1: '100 Main Street',
      line2: null,
      city: 'Springfield',
      state: 'State',
      postalCode: '12345',
      country: 'United States',
    },
    socialLinks: {
      website: 'https://fitzone.example',
      facebook: null,
      instagram: null,
      youtube: null,
    },
    facilities: ['Weights', 'Pool'],
  })
  assert.equal(JSON.stringify(gymResult).includes('internalNote'), false)

  assert.deepEqual(
    mapOwnerProfileResponse({
      success: true,
      data: { profile: ownerProfile },
    }).profile,
    {
      id: ownerId,
      name: 'Owner Name',
      email: 'owner@example.com',
      phone: '+1 555 123 4567',
      profileImage: '/uploads/owner.webp',
    },
  )
})

test('rejects malformed or unsafe API responses', () => {
  assert.throws(
    () => mapSettingsOverviewResponse({
      success: true,
      data: { profile: ownerProfile, gyms: [{ id: 'bad', name: 'Other' }] },
    }),
    /Invalid gym choice/,
  )
  assert.throws(
    () => mapOwnerProfileResponse({
      success: true,
      data: {
        profile: { ...ownerProfile, email: 'not-email' },
      },
    }),
    /Invalid owner profile/,
  )
  assert.throws(
    () => mapGymSettingsResponse({
      success: true,
      data: {
        gym: { ...gymSettings, facilities: 'not-an-array' },
      },
    }),
    /Invalid gym settings/,
  )
})

test('maps settings authorization and field validation errors', () => {
  assert.match(
    getSettingsErrorMessage({ statusCode: 401 }),
    /session has expired/i,
  )
  assert.match(
    getSettingsErrorMessage({ statusCode: 403 }),
    /permission/i,
  )
  assert.match(
    getSettingsErrorMessage({ statusCode: 404 }, 'gym'),
    /not found/i,
  )
  assert.equal(
    getSettingsErrorMessage({ statusCode: 409, message: 'Gym name exists.' }),
    'Gym name exists.',
  )
  assert.deepEqual(
    getSettingsFieldErrors({
      errors: [
        { field: 'contactInfo.email', message: 'Enter an email.' },
        { field: 'openingHours', message: 'Not supported.' },
        { field: 'address.city', message: 'Required.' },
      ],
    }),
    {
      'contactInfo.email': 'Enter an email.',
      'address.city': 'Required.',
    },
  )
})

test('owner settings route is registered under owner route group', () => {
  assert.equal(ROUTES.ownerSettings, '/owner/settings')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerSettings), true)
})
