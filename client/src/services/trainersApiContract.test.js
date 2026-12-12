import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildTrainerDetailsPath,
  buildTrainerListParams,
  buildTrainerStatusPath,
  buildTrainerStatusPayload,
  buildTrainerWritePayload,
  getTrainerErrorMessage,
  getTrainerFieldErrors,
  mapTrainerResponse,
  mapTrainersListResponse,
  TRAINERS_API_PATH,
} from './trainersApiContract.js'
import { ROUTES, ROUTE_GROUPS } from '../routes/routeConfig.js'

const trainer = {
  id: '507f1f77bcf86cd799439011',
  name: 'Alex Trainer',
  email: 'alex@example.com',
  phone: '+1 555 123 4567',
  profileImage: 'https://images.example.com/alex.jpg',
  specialization: 'Strength',
  experience: 5,
  bio: 'Strength coach',
  availability: 'Weekdays',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  gymId: '507f1f77bcf86cd799439012',
  owner: 'must-not-be-mapped',
  internalNote: 'must-not-be-mapped',
}

test('builds supported owner trainer list parameters', () => {
  assert.equal(TRAINERS_API_PATH, '/trainers')
  assert.deepEqual(
    buildTrainerListParams({
      page: 2,
      limit: 12,
      search: '  Alex ',
      status: 'inactive',
      gymId: 'must-not-be-sent',
    }),
    { page: 2, limit: 12, search: 'Alex', status: 'inactive' },
  )
  assert.deepEqual(
    buildTrainerListParams({
      page: 1,
      limit: 12,
      search: ' ',
      status: 'all',
    }),
    { page: 1, limit: 12 },
  )
})

test('maps trainer lists to safe fields and preserves server pagination', () => {
  const result = mapTrainersListResponse({
    success: true,
    data: {
      trainers: [trainer],
      pagination: {
        page: 1,
        limit: 12,
        total: 1,
        totalPages: 1,
        internal: 'must-not-be-mapped',
      },
    },
  })

  assert.deepEqual(result, {
    trainers: [{
      id: trainer.id,
      name: trainer.name,
      email: trainer.email,
      phone: trainer.phone,
      profileImage: trainer.profileImage,
      specialization: trainer.specialization,
      experience: trainer.experience,
      bio: trainer.bio,
      availability: trainer.availability,
      isActive: trainer.isActive,
      createdAt: trainer.createdAt,
      updatedAt: trainer.updatedAt,
    }],
    pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
  })
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
})

test('maps trainer detail and mutation responses to the trainer contract', () => {
  const result = mapTrainerResponse({
    success: true,
    data: { trainer },
  })

  assert.equal(result.trainer.name, trainer.name)
  assert.equal(result.trainer.id, trainer.id)
  assert.equal(JSON.stringify(result).includes('must-not-be-mapped'), false)
  assert.throws(
    () => mapTrainerResponse({ success: true, data: { trainer: {} } }),
    /Invalid trainer response/,
  )
})

test('writes only backend-supported profile fields and isolated status payloads', () => {
  assert.deepEqual(
    buildTrainerWritePayload({
      name: 'Alex Trainer',
      email: 'alex@example.com',
      phone: '+1 555 123 4567',
      profileImage: null,
      specialization: 'Strength',
      experience: 5,
      bio: 'Coach',
      availability: 'Weekdays',
      isActive: false,
      gym: 'must-not-be-sent',
      gymId: 'must-not-be-sent',
      userId: 'must-not-be-sent',
    }),
    {
      name: 'Alex Trainer',
      email: 'alex@example.com',
      phone: '+1 555 123 4567',
      profileImage: null,
      specialization: 'Strength',
      experience: 5,
      bio: 'Coach',
      availability: 'Weekdays',
    },
  )
  assert.deepEqual(buildTrainerStatusPayload(false), { isActive: false })
  assert.throws(() => buildTrainerStatusPayload('inactive'), /boolean/)
})

test('builds encoded detail and status endpoint paths', () => {
  assert.equal(
    buildTrainerDetailsPath('trainer/id'),
    '/trainers/trainer%2Fid',
  )
  assert.equal(
    buildTrainerStatusPath('507f1f77bcf86cd799439011'),
    '/trainers/507f1f77bcf86cd799439011/status',
  )
})

test('maps trainer API errors and allowlisted field validation errors', () => {
  assert.match(
    getTrainerErrorMessage({ statusCode: 401 }),
    /session has expired/i,
  )
  assert.match(
    getTrainerErrorMessage({ statusCode: 403 }),
    /permission/i,
  )
  assert.match(
    getTrainerErrorMessage({ statusCode: 404 }, 'detail'),
    /not found/i,
  )
  assert.equal(
    getTrainerErrorMessage({
      statusCode: 409,
      message: 'A trainer with this email already exists for this gym.',
    }),
    'A trainer with this email already exists for this gym.',
  )
  assert.deepEqual(
    getTrainerFieldErrors({
      errors: [
        { field: 'experience', message: 'Must be a whole number.' },
        { field: 'availability', message: 'Too long.' },
        { field: 'gym', message: 'Must not be client-editable.' },
      ],
    }),
    {
      experience: 'Must be a whole number.',
      availability: 'Too long.',
    },
  )
})

test('trainer management route is grouped under owner routes', () => {
  assert.equal(ROUTES.ownerTrainers, '/owner/trainers')
  assert.equal(ROUTE_GROUPS.owner.includes(ROUTES.ownerTrainers), true)
})
