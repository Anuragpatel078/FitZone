import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCmsGymPath,
  buildCmsListPath,
  buildCmsPublicationPath,
  getCmsErrorMessage,
  mapCmsGymsResponse,
  mapCmsPlansResponse,
  mapCmsResponse,
  mapCmsTrainersResponse,
  mapPublicTrainersResponse,
  mapPublicWebsiteResponse,
} from './cmsApiContract.js'

const gymId = '507f1f77bcf86cd799439011'
const trainerId = '507f1f77bcf86cd799439012'
const planId = '507f1f77bcf86cd799439013'

const about = {
  headline: 'A better gym',
  introduction: 'Welcome to the club.',
  description: '',
  mission: '',
  imageUrl: null,
}

const section = {
  status: 'published',
  hasUnpublishedChanges: false,
  publishedAt: '2026-01-01T00:00:00.000Z',
  draft: about,
  published: about,
}

test('builds explicit gym, pagination, and publication routes', () => {
  assert.equal(buildCmsGymPath(gymId), `/cms/gyms/${gymId}`)
  assert.equal(
    buildCmsListPath(gymId, 'trainers', { page: 2, limit: 10 }),
    `/cms/gyms/${gymId}/trainers?page=2&limit=10`,
  )
  assert.equal(
    buildCmsPublicationPath(gymId, 'plans', planId),
    `/cms/gyms/${gymId}/plans/${planId}/publication`,
  )
})

test('maps owner CMS sections and keeps only allowlisted content', () => {
  const cms = mapCmsResponse({
    success: true,
    data: {
      gym: { id: gymId, name: 'FitZone', owner: 'hidden' },
      sections: {
        about: section,
        facilities: {
          ...section,
          draft: [{
            id: null,
            title: 'Strength floor',
            description: '',
            imageUrl: null,
            displayOrder: 0,
          }],
          published: [{
            id: planId,
            title: 'Strength floor',
            description: '',
            imageUrl: null,
            displayOrder: 0,
          }],
        },
      },
    },
  })

  assert.equal(cms.gym.name, 'FitZone')
  assert.equal(cms.sections.about.status, 'published')
  assert.equal(cms.sections.facilities.draft[0].id, null)
  assert.equal(JSON.stringify(cms).includes('hidden'), false)
})

test('maps gym choices, paginated plans/trainers, and validates public content shapes', () => {
  const gyms = mapCmsGymsResponse({
    success: true,
    data: { gyms: [{ id: gymId, name: 'FitZone', owner: 'private' }] },
  })
  assert.deepEqual(gyms, [{ id: gymId, name: 'FitZone' }])

  const pagination = { page: 1, limit: 10, total: 1, totalPages: 1 }
  const trainer = {
    id: trainerId,
    name: 'Coach',
    specialization: 'Strength',
    experience: 5,
    bio: null,
    profileImage: null,
    availability: null,
    isActive: true,
    isPublished: true,
    email: 'private@example.test',
  }
  const plan = {
    id: planId,
    name: 'Monthly',
    price: 99,
    duration: 30,
    features: [],
    isActive: true,
    isPublished: false,
  }
  const trainers = mapCmsTrainersResponse({
    success: true,
    data: { trainers: [trainer], pagination },
  })
  const plans = mapCmsPlansResponse({
    success: true,
    data: { plans: [plan], pagination },
  })
  assert.equal(trainers.trainers[0].id, trainerId)
  assert.equal(JSON.stringify(trainers).includes('private@example.test'), false)
  assert.equal(plans.plans[0].isPublished, false)

  const website = mapPublicWebsiteResponse({
    success: true,
    data: {
      gymName: 'FitZone',
      contact: {
        email: 'hello@fitzone.example',
        phone: '+91 80 0000 0000',
        address: {
          line1: '12 Fitness Road',
          line2: '',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560001',
          country: 'India',
        },
      },
      about,
      facilities: [],
      owner: 'not mapped',
    },
  })
  assert.equal(website.about.headline, about.headline)
  assert.equal(website.contact.email, 'hello@fitzone.example')
  assert.equal(website.contact.address.city, 'Bengaluru')
  assert.equal(JSON.stringify(website).includes('not mapped'), false)
})

test('public trainer mapping does not require or expose management flags', () => {
  const trainers = mapPublicTrainersResponse({
    success: true,
    data: {
      trainers: [{
        id: trainerId,
        name: 'Coach',
        specialization: 'Strength',
        experience: 3,
        bio: 'Training coach',
        profileImage: null,
        availability: null,
        isActive: true,
        email: 'private@example.test',
      }],
    },
  })

  assert.equal(trainers[0].name, 'Coach')
  assert.equal('email' in trainers[0], false)
  assert.equal('isActive' in trainers[0], false)
})

test('rejects malformed or unsuccessful CMS API responses and reports safely', () => {
  assert.throws(
    () => mapCmsGymsResponse({ success: false, message: 'Denied' }),
    /Denied/,
  )
  assert.throws(
    () => mapPublicWebsiteResponse({
      success: true,
      data: { gymName: null, about: null, facilities: [{ title: 'bad' }] },
    }),
    /Invalid CMS facility/,
  )
  assert.match(getCmsErrorMessage({ statusCode: 403 }), /permission/i)
  assert.match(getCmsErrorMessage({ statusCode: 503 }), /could not be loaded/i)
})
