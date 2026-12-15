import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMemberPasswordChangePayload,
  buildMemberProfileUpdatePayload,
  getMemberProfileErrorMessage,
  mapMemberPasswordChangeResponse,
  mapMemberProfileResponse,
  MEMBER_CHANGE_PASSWORD_API_PATH,
  MEMBER_PROFILE_API_PATH,
} from './memberProfileApiContract.js'
import {
  consumeMemberPasswordChangeNotice,
  createMemberProfileService,
  setMemberPasswordChangeNotice,
} from './memberProfile.service.js'

const memberId = '507f1f77bcf86cd799439011'

const profileResponse = {
  success: true,
  message: 'Member profile retrieved successfully.',
  data: {
    profile: {
      id: memberId,
      name: 'Jordan Member',
      email: 'jordan@example.test',
      phone: '+1 (415) 555-2671',
      profileImage: 'https://cdn.example.test/member.png',
      password: 'must-not-be-mapped',
      role: 'owner',
      tokenVersion: 10,
    },
  },
}

test('builds profile payloads from editable fields only', () => {
  assert.equal(MEMBER_PROFILE_API_PATH, '/member/profile')
  assert.deepEqual(
    buildMemberProfileUpdatePayload({
      name: '  Jordan Member  ',
      phone: ' +1 (415) 555-2671 ',
      profileImage: 'https://cdn.example.test/member.png',
    }),
    {
      name: 'Jordan Member',
      phone: '+1 (415) 555-2671',
      profileImage: 'https://cdn.example.test/member.png',
    },
  )
  assert.deepEqual(
    buildMemberProfileUpdatePayload({ phone: '', profileImage: null }),
    { phone: null, profileImage: null },
  )
  assert.deepEqual(
    buildMemberProfileUpdatePayload({ profileImage: '/uploads/member.webp' }),
    { profileImage: '/uploads/member.webp' },
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({
      profileImage: '/uploads/../private.webp',
    }),
    /HTTPS URL or a legacy \/uploads path/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({ email: 'new@example.test' }),
    /Only name, phone, and profile image/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({ role: 'owner' }),
    /Only name, phone, and profile image/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({ memberId }),
    /Only name, phone, and profile image/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({ name: '   ' }),
    /Name must be between/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({ phone: '555-ABC' }),
    /valid phone number/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({ phone: '123456' }),
    /valid phone number/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({
      profileImage: 'http://cdn.example.test/member.png',
    }),
    /valid HTTPS URL/,
  )
  assert.throws(
    () => buildMemberProfileUpdatePayload({
      profileImage: 'https://user:pass@cdn.example.test/member.png',
    }),
    /valid HTTPS URL/,
  )
})

test('maps profile responses to safe fields and rejects malformed data', () => {
  const mapped = mapMemberProfileResponse(profileResponse)

  assert.deepEqual(mapped.profile, {
    id: memberId,
    name: 'Jordan Member',
    email: 'jordan@example.test',
    phone: '+1 (415) 555-2671',
    profileImage: 'https://cdn.example.test/member.png',
  })
  assert.equal(JSON.stringify(mapped).includes('must-not-be-mapped'), false)
  assert.throws(
    () => mapMemberProfileResponse({
      ...profileResponse,
      data: {
        profile: { ...profileResponse.data.profile, id: 'invalid' },
      },
    }),
    /Invalid member profile response/,
  )
})

test('password contract sends only current and new passwords', () => {
  assert.equal(
    MEMBER_CHANGE_PASSWORD_API_PATH,
    '/member/change-password',
  )
  assert.deepEqual(
    buildMemberPasswordChangePayload({
      currentPassword: 'CurrentPass1!',
      newPassword: 'NewSecurePass2!',
    }),
    {
      currentPassword: 'CurrentPass1!',
      newPassword: 'NewSecurePass2!',
    },
  )
  assert.throws(
    () => buildMemberPasswordChangePayload({
      currentPassword: 'CurrentPass1!',
      newPassword: 'NewSecurePass2!',
      confirmPassword: 'NewSecurePass2!',
    }),
    /Only current and new password values/,
  )
  assert.deepEqual(
    mapMemberPasswordChangeResponse({
      success: true,
      message: 'Password changed successfully. Please log in again.',
      data: null,
    }),
    { message: 'Password changed successfully. Please log in again.' },
  )
})

test('profile service uses authenticated requests, CSRF, and no user identifiers', async () => {
  const calls = []
  const client = {
    async get(path, options) {
      calls.push({ method: 'get', path, options })
      return profileResponse
    },
    async patch(path, payload, options) {
      calls.push({ method: 'patch', path, payload, options })
      if (path === MEMBER_PROFILE_API_PATH) {
        return {
          ...profileResponse,
          data: {
            profile: {
              ...profileResponse.data.profile,
              name: payload.name || profileResponse.data.profile.name,
              phone: payload.phone ?? profileResponse.data.profile.phone,
            },
          },
        }
      }

      return {
        success: true,
        message: 'Password changed successfully. Please log in again.',
        data: null,
      }
    },
  }
  const csrfRequest = async (requestFactory) => requestFactory('test-csrf-token')
  const service = createMemberProfileService({ client, csrfRequest })
  const controller = new AbortController()

  await service.getProfile({ signal: controller.signal })
  const updated = await service.updateProfile({ name: 'Updated Member' })
  const passwordResponse = await service.changePassword({
    currentPassword: 'CurrentPass1!',
    newPassword: 'NewSecurePass2!',
  })

  assert.equal(calls[0].path, MEMBER_PROFILE_API_PATH)
  assert.equal(calls[0].options.signal, controller.signal)
  assert.deepEqual(calls[1].payload, { name: 'Updated Member' })
  assert.deepEqual(calls[1].options.headers, {
    'X-CSRF-Token': 'test-csrf-token',
  })
  assert.deepEqual(calls[2].payload, {
    currentPassword: 'CurrentPass1!',
    newPassword: 'NewSecurePass2!',
  })
  assert.deepEqual(calls[2].options.headers, {
    'X-CSRF-Token': 'test-csrf-token',
  })
  assert.equal(JSON.stringify(calls).includes(memberId), false)
  assert.equal(updated.profile.name, 'Updated Member')
  assert.match(passwordResponse.message, /log in again/)
})

test('profile service surfaces request errors and maps retry guidance', async () => {
  const service = createMemberProfileService({
    client: {
      async get() {
        throw new Error('request unavailable')
      },
    },
  })

  await assert.rejects(service.getProfile(), /request unavailable/)
  assert.equal(
    getMemberProfileErrorMessage({ statusCode: 503 }, 'password'),
    'Account services are temporarily unavailable. Try again shortly.',
  )
  assert.equal(
    getMemberProfileErrorMessage({ statusCode: 401 }),
    'Your session has expired. Sign in again to continue.',
  )
  assert.equal(
    getMemberProfileErrorMessage(
      { statusCode: 401, message: 'Current password is incorrect.' },
      'password',
    ),
    'Current password is incorrect.',
  )
})

test('password change notice is consumed once for the sign-in screen', () => {
  setMemberPasswordChangeNotice(
    'Password changed successfully. Please log in again.',
  )

  assert.equal(
    consumeMemberPasswordChangeNotice(),
    'Password changed successfully. Please log in again.',
  )
  assert.equal(consumeMemberPasswordChangeNotice(), '')
})
