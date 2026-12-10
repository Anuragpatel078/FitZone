const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: require('path').join(__dirname, '..', '.env') });

// Set deterministic test defaults only if env vars are absent
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'fitzone_test_secret_key_change_in_prod';
process.env.JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';
// Keep test rate limits reachable within a single suite run without breaking real behavior
process.env.FORGOT_RATE_LIMIT_MAX = '4';
process.env.AUTH_RATE_LIMIT_MAX = '12';

const connectDB = require('../src/config/db');
const app = require('../src/app');
const apiRoutes = require('../src/routes/index');
const User = require('../src/models/User');
const { protect } = require('../src/middleware/auth');
const { adminOnly } = require('../src/middleware/admin');

// Mount a temporary test-only admin route on the API router (before notFound/errorHandler)
apiRoutes.get('/test-admin-only', protect, adminOnly, (req, res) => {
  res.status(200).json({ success: true, role: req.user.role });
});

let server;
let baseUrl;
const runId = Date.now();
const testEmail = `auth.test.${runId}@fitzone.test`;
const testEmailUpper = `AUTH.TEST.${runId}@FITZONE.TEST`;
const adminEmail = `admin.test.${runId}@fitzone.test`;
const initialPassword = 'Password@123';
const changedPassword = 'NewPassword@456';
const resetNewPassword = 'ResetPassword@789';

function extractTokenCookie(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const raw of setCookie) {
    if (raw.startsWith('token=')) {
      const pair = raw.split(';')[0];
      return pair;
    }
  }
  return null;
}

function getRawSetCookies(res) {
  return res.headers.getSetCookie ? res.headers.getSetCookie() : [];
}

async function request(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, res };
}

describe('FITZONE Phase 5 — Complete Authentication System', () => {
  let activeCookie = null;

  before(async () => {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await User.deleteMany({
      email: { $in: [testEmail, adminEmail, `rate.${runId}@fitzone.test`] },
    });
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close(false);
  });

  it('1. Registers a new user, hashes password, locks role=user, sets httpOnly cookie, and auto-logs in', async () => {
    const { status, json, res } = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Member',
        email: `  ${testEmailUpper}  `,
        phone: '+91 9876543210',
        password: initialPassword,
        role: 'admin', // Attempt privilege escalation on registration
      },
    });

    assert.equal(status, 201);
    assert.equal(json.success, true);
    assert.equal(json.data.user.email, testEmail);
    assert.equal(json.data.user.role, 'user');
    assert.equal(json.data.user.password, undefined);
    assert.equal(json.data.token, undefined);

    const cookie = extractTokenCookie(res);
    assert.ok(cookie && cookie.startsWith('token=') && cookie.length > 10);
    const rawCookies = getRawSetCookies(res).join('; ');
    assert.match(rawCookies, /HttpOnly/i);

    activeCookie = cookie;

    // Verify auto-login works on protected /auth/me immediately
    const me = await request('/auth/me', { cookie: activeCookie });
    assert.equal(me.status, 200);
    assert.equal(me.json.data.user.email, testEmail);
    assert.equal(me.json.data.user.password, undefined);
    assert.equal(me.json.data.user.tokenVersion, undefined);
  });

  it('2. Rejects duplicate email registration (409)', async () => {
    const { status, json } = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Duplicate User',
        email: testEmail,
        phone: '9876543210',
        password: initialPassword,
      },
    });

    assert.equal(status, 409);
    assert.equal(json.success, false);
  });

  it('3. Logs out and clears authentication cookie', async () => {
    const { status, json, res } = await request('/auth/logout', {
      method: 'POST',
      cookie: activeCookie,
    });

    assert.equal(status, 200);
    assert.equal(json.success, true);
    const rawCookies = getRawSetCookies(res).join('; ');
    assert.match(rawCookies, /token=;/);
  });

  it('4. Rejects protected endpoint /auth/me without cookie (401)', async () => {
    const { status, json } = await request('/auth/me');
    assert.equal(status, 401);
    assert.equal(json.success, false);
  });

  it('5. Rejects login with missing credentials (400)', async () => {
    const { status, json } = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmail },
    });
    assert.equal(status, 400);
    assert.equal(json.success, false);
  });

  it('6. Rejects login with incorrect password using generic message (401)', async () => {
    const { status, json } = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: 'WrongPassword@1' },
    });
    assert.equal(status, 401);
    assert.equal(json.success, false);
    assert.equal(json.message, 'Invalid credentials');
  });

  it('7. Logs in with valid credentials, updates lastLogin, sets httpOnly cookie, and hides JWT from body', async () => {
    const { status, json, res } = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmailUpper, password: initialPassword },
    });

    assert.equal(status, 200);
    assert.equal(json.success, true);
    assert.ok(json.data.user.lastLogin);
    assert.equal(json.data.token, undefined);
    assert.equal(json.data.user.password, undefined);

    activeCookie = extractTokenCookie(res);
    assert.ok(activeCookie);
  });

  it('8. Accesses protected endpoint /auth/me with valid cookie (200)', async () => {
    const { status, json } = await request('/auth/me', { cookie: activeCookie });
    assert.equal(status, 200);
    assert.equal(json.data.user.email, testEmail);
  });

  it('9. Rejects invalid and expired JWT tokens (401)', async () => {
    const invalidRes = await request('/auth/me', {
      cookie: 'token=not.a.valid.jwt',
    });
    assert.equal(invalidRes.status, 401);

    const expiredToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), tokenVersion: 0 },
      process.env.JWT_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await request('/auth/me', {
      cookie: `token=${expiredToken}`,
    });
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredRes.json.message, 'Token expired');
  });

  it('10. Updates allowed profile fields and blocks mass assignment of role/email/isActive', async () => {
    const { status, json } = await request('/users/profile', {
      method: 'PATCH',
      cookie: activeCookie,
      body: {
        name: 'Updated Member',
        phone: '+91 9123456789',
        profileImage: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
        role: 'admin',
        email: 'hacked@fitzone.test',
        isActive: false,
      },
    });

    assert.equal(status, 200);
    assert.equal(json.data.user.name, 'Updated Member');
    assert.equal(json.data.user.phone, '+91 9123456789');
    assert.equal(
      json.data.user.profileImage,
      'https://res.cloudinary.com/demo/image/upload/sample.jpg'
    );
    assert.equal(json.data.user.role, 'user');
    assert.equal(json.data.user.email, testEmail);
    assert.equal(json.data.user.isActive, true);
  });

  it('11. Rejects profile update containing only restricted fields (400)', async () => {
    const { status } = await request('/users/profile', {
      method: 'PATCH',
      cookie: activeCookie,
      body: { role: 'admin' },
    });
    assert.equal(status, 400);
  });

  it('12. Enforces adminOnly middleware (403 for user, 200 for admin)', async () => {
    const userRes = await request('/test-admin-only', { cookie: activeCookie });
    assert.equal(userRes.status, 403);

    const adminUser = await User.create({
      name: 'Admin Tester',
      email: adminEmail,
      phone: '+91 9998887776',
      password: initialPassword,
      role: 'admin',
    });
    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: adminEmail, password: initialPassword },
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractTokenCookie(adminLogin.res);

    const adminRes = await request('/test-admin-only', { cookie: adminCookie });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.json.role, 'admin');
    assert.ok(adminUser._id);
  });

  it('13. Changes password, invalidates old JWT via tokenVersion, and requires re-login', async () => {
    const oldCookie = activeCookie;

    // Wrong current password should fail
    const badChange = await request('/users/change-password', {
      method: 'PATCH',
      cookie: oldCookie,
      body: { currentPassword: 'WrongPassword@1', newPassword: changedPassword },
    });
    assert.equal(badChange.status, 401);

    // Valid password change
    const changeRes = await request('/users/change-password', {
      method: 'PATCH',
      cookie: oldCookie,
      body: { currentPassword: initialPassword, newPassword: changedPassword },
    });
    assert.equal(changeRes.status, 200);
    assert.equal(changeRes.json.success, true);

    // Old JWT cookie must now be rejected due to incremented tokenVersion
    const staleMe = await request('/auth/me', { cookie: oldCookie });
    assert.equal(staleMe.status, 401);

    // Old password cannot log in
    const oldLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: initialPassword },
    });
    assert.equal(oldLogin.status, 401);

    // New password logs in cleanly
    const newLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: changedPassword },
    });
    assert.equal(newLogin.status, 200);
    activeCookie = extractTokenCookie(newLogin.res);
    assert.ok(activeCookie);
  });

  it('14. Rejects inactive account on both protected routes and login (403)', async () => {
    await User.updateOne({ email: testEmail }, { isActive: false });

    const meRes = await request('/auth/me', { cookie: activeCookie });
    assert.equal(meRes.status, 403);

    const loginRes = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: changedPassword },
    });
    assert.equal(loginRes.status, 403);

    // Reactivate for reset-password test
    await User.updateOne({ email: testEmail }, { isActive: true });
  });

  it('15. Handles forgot-password generically and resets password with valid vs expired token', async () => {
    // Non-existent email returns identical generic 200 response
    const missingForgot = await request('/auth/forgot-password', {
      method: 'POST',
      body: { email: `nonexistent.${runId}@fitzone.test` },
    });
    assert.equal(missingForgot.status, 200);

    // Existing email sets hashed reset token without exposing raw token in response
    const forgotRes = await request('/auth/forgot-password', {
      method: 'POST',
      body: { email: testEmail },
    });
    assert.equal(forgotRes.status, 200);
    assert.equal(forgotRes.json.data, null);

    // Expired token test
    const expiredRawToken = crypto.randomBytes(32).toString('hex');
    const expiredHash = crypto.createHash('sha256').update(expiredRawToken).digest('hex');
    await User.updateOne(
      { email: testEmail },
      {
        passwordResetToken: expiredHash,
        passwordResetExpires: new Date(Date.now() - 60 * 1000),
      }
    );

    const expiredReset = await request(`/auth/reset-password/${expiredRawToken}`, {
      method: 'POST',
      body: { password: resetNewPassword },
    });
    assert.equal(expiredReset.status, 400);

    // Valid token test
    const validRawToken = crypto.randomBytes(32).toString('hex');
    const validHash = crypto.createHash('sha256').update(validRawToken).digest('hex');
    await User.updateOne(
      { email: testEmail },
      {
        passwordResetToken: validHash,
        passwordResetExpires: new Date(Date.now() + 10 * 60 * 1000),
      }
    );

    const validReset = await request(`/auth/reset-password/${validRawToken}`, {
      method: 'POST',
      body: { password: resetNewPassword },
    });
    assert.equal(validReset.status, 200);

    // Can log in with reset password
    const loginAfterReset = await request('/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: resetNewPassword },
    });
    assert.equal(loginAfterReset.status, 200);
  });

  it('16. Enforces express-rate-limit on forgot-password (429)', async () => {
    // Already made 2 forgot-password calls earlier; FORGOT_RATE_LIMIT_MAX is 4 in this test run
    let gotRateLimited = false;
    for (let i = 0; i < 6; i++) {
      const res = await request('/auth/forgot-password', {
        method: 'POST',
        body: { email: `rate.${runId}@fitzone.test` },
      });
      if (res.status === 429) {
        gotRateLimited = true;
        break;
      }
    }
    assert.equal(gotRateLimited, true);
  });

  it('17. Enforces express-rate-limit on login (429)', async () => {
    let gotRateLimited = false;
    for (let i = 0; i < 15; i++) {
      const res = await request('/auth/login', {
        method: 'POST',
        body: { email: testEmail, password: 'WrongPassword@1' },
      });
      if (res.status === 429) {
        gotRateLimited = true;
        break;
      }
    }
    assert.equal(gotRateLimited, true);
  });
});
