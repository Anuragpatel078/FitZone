import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getEmailVerificationRedirect,
  getPostLoginRedirect,
  getProtectedRedirect,
  getRoleRedirect,
} from './routeAccess.js'
import { ROUTES, ROUTE_GROUPS } from './routeConfig.js'

test('preserves authenticated-role destinations from protected deep links', () => {
  const requestedLocation = {
    pathname: ROUTES.memberProfile,
    search: '?tab=security',
    hash: '#password',
  }

  assert.deepEqual(
    getProtectedRedirect(false, requestedLocation),
    {
      to: ROUTES.login,
      state: { from: requestedLocation },
    },
  )
  assert.deepEqual(
    getPostLoginRedirect('user', requestedLocation),
    requestedLocation,
  )
  assert.deepEqual(
    getPostLoginRedirect('owner', {
      pathname: ROUTES.ownerSettings,
      search: '',
      hash: '',
    }),
    {
      pathname: ROUTES.ownerSettings,
      search: '',
      hash: '',
    },
  )
})

test('does not redirect a signed-in role to a different role route', () => {
  assert.equal(
    getPostLoginRedirect('user', { pathname: ROUTES.ownerSettings }),
    ROUTES.memberDashboard,
  )
  assert.equal(
    getPostLoginRedirect('owner', { pathname: ROUTES.memberProfile }),
    ROUTES.ownerDashboard,
  )
  assert.equal(
    getPostLoginRedirect('user', { pathname: '/dashboard/not-a-route' }),
    ROUTES.memberDashboard,
  )
  assert.equal(getPostLoginRedirect('trainer'), ROUTES.home)
})

test('keeps role guards limited to owner and user routes', () => {
  assert.equal(getRoleRedirect('owner', ['owner']), null)
  assert.equal(getRoleRedirect('user', ['user']), null)
  assert.equal(getRoleRedirect('owner', ['user']), ROUTES.accessDenied)
  assert.equal(getRoleRedirect('user', ['owner']), ROUTES.accessDenied)
  assert.equal(getRoleRedirect('trainer', ['trainer']), ROUTES.accessDenied)
})

test('email verification has a public route for emailed token links', () => {
  assert.equal(ROUTES.verifyEmail, '/verify-email')
  assert.ok(ROUTE_GROUPS.authentication.includes(ROUTES.verifyEmail))
})

test('unverified members are routed to verification with a safe return location', () => {
  const requestedLocation = {
    pathname: ROUTES.memberProfile,
    search: '',
    hash: '',
  }

  assert.deepEqual(
    getEmailVerificationRedirect(
      { role: 'user', email: 'member@example.test', isEmailVerified: false },
      requestedLocation,
    ),
    {
      to: ROUTES.verifyEmail,
      state: {
        verificationRequired: true,
        email: 'member@example.test',
        from: requestedLocation,
      },
    },
  )
  assert.equal(
    getEmailVerificationRedirect(
      { role: 'user', isEmailVerified: true },
      requestedLocation,
    ),
    null,
  )
  assert.equal(
    getEmailVerificationRedirect(
      { role: 'owner', isEmailVerified: false },
      requestedLocation,
    ),
    null,
  )
})

test('only member checkout paths with actual plan IDs survive login', () => {
  const path = { pathname: '/checkout/0123456789abcdef01234567', search: '', hash: '' }
  assert.deepEqual(getPostLoginRedirect('user', path), path)
  assert.equal(getPostLoginRedirect('owner', path), ROUTES.ownerDashboard)
  for (const pathname of ['//external', '/checkout/:planId', '/checkout/../owner']) {
    assert.equal(getPostLoginRedirect('user', { pathname }), ROUTES.memberDashboard)
  }
})
