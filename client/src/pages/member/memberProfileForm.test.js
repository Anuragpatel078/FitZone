import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ROUTES,
  ROUTE_GROUPS,
} from '../../routes/routeConfig.js'
import {
  validateMemberPasswordForm,
  validateMemberProfileForm,
} from './memberProfileForm.js'

const originalProfile = {
  name: 'Jordan Member',
  phone: null,
  profileImage: null,
}

test('member profile route is part of the member-only route group', () => {
  assert.equal(ROUTES.memberProfile, '/dashboard/profile')
  assert.equal(ROUTE_GROUPS.member.includes(ROUTES.memberProfile), true)
})

test('profile validation submits only changed allowlisted fields', () => {
  assert.deepEqual(
    validateMemberProfileForm(
      {
        name: ' Jordan Member ',
        phone: '+1 (415) 555-2671',
        profileImage: '',
      },
      originalProfile,
    ),
    { phone: '+1 (415) 555-2671' },
  )

  assert.deepEqual(
    validateMemberProfileForm(
      {
        name: 'Jordan Updated',
        phone: '',
        profileImage: '',
      },
      originalProfile,
    ),
    { name: 'Jordan Updated' },
  )

  assert.deepEqual(
    validateMemberProfileForm(
      {
        name: 'Jordan Member',
        phone: '',
        profileImage: '/uploads/member.webp',
      },
      originalProfile,
    ),
    { profileImage: '/uploads/member.webp' },
  )

  assert.throws(
    () => validateMemberProfileForm(
      {
        name: 'Jordan Member',
        phone: '',
        profileImage: '',
      },
      originalProfile,
    ),
    /no profile changes/,
  )
  assert.throws(
    () => validateMemberProfileForm(
      {
        name: 'Jordan Member',
        phone: '123456',
        profileImage: '',
      },
      originalProfile,
    ),
    /valid phone number/,
  )
  assert.throws(
    () => validateMemberProfileForm(
      {
        name: 'Jordan Member',
        phone: '',
        profileImage: 'http://example.test/member.png',
      },
      originalProfile,
    ),
    /valid HTTPS URL/,
  )
})

test('password validation confirms values and excludes confirmation from payload', () => {
  assert.deepEqual(
    validateMemberPasswordForm({
      currentPassword: 'CurrentPass1!',
      newPassword: 'NewSecurePass2!',
      confirmPassword: 'NewSecurePass2!',
    }),
    {
      currentPassword: 'CurrentPass1!',
      newPassword: 'NewSecurePass2!',
    },
  )

  assert.throws(
    () => validateMemberPasswordForm({
      currentPassword: '',
      newPassword: 'NewSecurePass2!',
      confirmPassword: 'NewSecurePass2!',
    }),
    /current password/,
  )
  assert.throws(
    () => validateMemberPasswordForm({
      currentPassword: 'CurrentPass1!',
      newPassword: 'weakpass',
      confirmPassword: 'weakpass',
    }),
    /uppercase, lowercase/,
  )
  assert.throws(
    () => validateMemberPasswordForm({
      currentPassword: 'CurrentPass1!',
      newPassword: 'NewSecurePass2!',
      confirmPassword: 'DifferentPass3!',
    }),
    /confirmation does not match/,
  )
  assert.throws(
    () => validateMemberPasswordForm({
      currentPassword: 'CurrentPass1!',
      newPassword: 'CurrentPass1!',
      confirmPassword: 'CurrentPass1!',
    }),
    /differ from your current password/,
  )
  assert.throws(
    () => validateMemberPasswordForm({
      currentPassword: 'CurrentPass1!',
      newPassword: `${'A'.repeat(70)}1!a`,
      confirmPassword: `${'A'.repeat(70)}1!a`,
    }),
    /72 UTF-8 bytes/,
  )
})
