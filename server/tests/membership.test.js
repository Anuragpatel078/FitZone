const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: require('path').join(__dirname, '..', '.env') });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'fitzone_test_secret_key_change_in_prod';
process.env.JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';
process.env.AUTH_RATE_LIMIT_MAX = '50';

const connectDB = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const Plan = require('../src/models/Plan');
const Membership = require('../src/models/Membership');
const Payment = require('../src/models/Payment');
const { addCalendarMonths } = require('../src/utils/date');
const { activateMembershipFromVerifiedPayment } = require('../src/services/membership.service');
const { expireOverdueMemberships } = require('../src/services/membershipExpiry.service');

let server;
let baseUrl;
const runId = Date.now();
const userAEmail = `member.a.${runId}@fitzone.test`;
const userBEmail = `member.b.${runId}@fitzone.test`;
const adminEmail = `admin.p6.${runId}@fitzone.test`;
const password = 'Password@123';

const createdPlanIds = [];
const createdUserEmails = [userAEmail, userBEmail, adminEmail];

function extractTokenCookie(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const raw of setCookie) {
    if (raw.startsWith('token=')) return raw.split(';')[0];
  }
  return null;
}

async function request(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, res };
}

describe('FITZONE Phase 6 — Membership Plans & Membership Lifecycle', () => {
  let userACookie;
  let userBCookie;
  let adminCookie;
  let userAId;
  let activePlanId;
  let inactivePlanId;
  let preparedMembershipId;
  let preparedPaymentId;

  before(async () => {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;

    // Register user A & user B via public endpoint
    const regA = await request('/auth/register', {
      method: 'POST',
      body: { name: 'Alpha Member', email: userAEmail, phone: '9876543210', password },
    });
    assert.equal(regA.status, 201);
    userAId = regA.json.data.user.id;
    userACookie = extractTokenCookie(regA.res);

    const regB = await request('/auth/register', {
      method: 'POST',
      body: { name: 'Beta Member', email: userBEmail, phone: '9876543211', password },
    });
    assert.equal(regB.status, 201);
    userBCookie = extractTokenCookie(regB.res);

    // Create admin user in DB and log in
    await User.create({
      name: 'Admin Phase6',
      email: adminEmail,
      phone: '9876543212',
      password,
      role: 'admin',
    });
    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: adminEmail, password },
    });
    assert.equal(adminLogin.status, 200);
    adminCookie = extractTokenCookie(adminLogin.res);
  });

  after(async () => {
    const users = await User.find({ email: { $in: createdUserEmails } }).select('_id');
    const userIds = users.map((u) => u._id);

    await Payment.deleteMany({ user: { $in: userIds } });
    await Membership.deleteMany({ user: { $in: userIds } });
    await Plan.deleteMany({ _id: { $in: createdPlanIds } });
    await User.deleteMany({ _id: { $in: userIds } });

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close(false);
  });

  it('1. Admin creates active and inactive plans and blocks duplicate plan names', async () => {
    const res1 = await request('/admin/plans', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: `Test Monthly ${runId}`,
        durationInMonths: 1,
        price: 1499,
        description: 'Monthly plan for integration tests',
        features: ['Gym access', 'Locker room'],
        isActive: true,
      },
    });
    assert.equal(res1.status, 201);
    activePlanId = res1.json.data.plan._id;
    createdPlanIds.push(activePlanId);

    const res2 = await request('/admin/plans', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: `Test Legacy ${runId}`,
        durationInMonths: 6,
        price: 6999,
        description: 'Inactive plan for visibility check',
        features: ['Gym access'],
        isActive: false,
      },
    });
    assert.equal(res2.status, 201);
    inactivePlanId = res2.json.data.plan._id;
    createdPlanIds.push(inactivePlanId);

    // Duplicate case-insensitive name rejected
    const dup = await request('/admin/plans', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: `test monthly ${runId}`,
        durationInMonths: 1,
        price: 1599,
        description: 'Duplicate name',
        features: ['Gym access'],
      },
    });
    assert.equal(dup.status, 409);
  });

  it('2. Normal user cannot create or modify plans (403)', async () => {
    const resAdminEndpoint = await request('/admin/plans', {
      method: 'POST',
      cookie: userACookie,
      body: {
        name: `Unauthorized Plan ${runId}`,
        durationInMonths: 1,
        price: 999,
        description: 'Should fail',
        features: ['Gym access'],
      },
    });
    assert.equal(resAdminEndpoint.status, 403);

    const resPublicEndpoint = await request(`/plans/${activePlanId}`, {
      method: 'PATCH',
      cookie: userACookie,
      body: { price: 1 },
    });
    assert.equal(resPublicEndpoint.status, 403);
  });

  it('3. Rejects invalid plan price, fractional/zero duration, and invalid ObjectIds (400)', async () => {
    const badPrice = await request('/admin/plans', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: `Bad Price ${runId}`,
        durationInMonths: 1,
        price: -50,
        description: 'Negative price',
        features: ['Gym access'],
      },
    });
    assert.equal(badPrice.status, 400);

    const badDuration = await request('/admin/plans', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: `Bad Duration ${runId}`,
        durationInMonths: 1.5,
        price: 500,
        description: 'Non-integer duration',
        features: ['Gym access'],
      },
    });
    assert.equal(badDuration.status, 400);

    const badId = await request('/plans/not-a-valid-object-id');
    assert.equal(badId.status, 400);
  });

  it('4. Public listing returns active plans and hides inactive plans', async () => {
    const listRes = await request('/plans');
    assert.equal(listRes.status, 200);
    const ids = listRes.json.data.plans.map((p) => p._id);
    assert.ok(ids.includes(activePlanId));
    assert.ok(!ids.includes(inactivePlanId));

    const activeDetail = await request(`/plans/${activePlanId}`);
    assert.equal(activeDetail.status, 200);

    const inactiveDetail = await request(`/plans/${inactivePlanId}`);
    assert.equal(inactiveDetail.status, 404);
  });

  it('5. Admin updates plan pricing/details and toggles status', async () => {
    const upd = await request(`/admin/plans/${activePlanId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { price: 1799, description: 'Updated monthly plan description' },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.json.data.plan.price, 1799);

    const deactivate = await request(`/admin/plans/${activePlanId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { isActive: false },
    });
    assert.equal(deactivate.status, 200);
    assert.equal(deactivate.json.data.plan.isActive, false);

    const reactivate = await request(`/admin/plans/${activePlanId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { isActive: true },
    });
    assert.equal(reactivate.status, 200);
    assert.equal(reactivate.json.data.plan.isActive, true);
  });

  it('6. Purchase preparation rejects inactive/nonexistent plans (404)', async () => {
    const inactiveRes = await request('/memberships/prepare-purchase', {
      method: 'POST',
      cookie: userACookie,
      body: { planId: inactivePlanId },
    });
    assert.equal(inactiveRes.status, 404);

    const missingRes = await request('/memberships/prepare-purchase', {
      method: 'POST',
      cookie: userACookie,
      body: { planId: new mongoose.Types.ObjectId().toString() },
    });
    assert.equal(missingRes.status, 404);
  });

  it('7. Purchase preparation reads authoritative DB price, keeps membership pending, and handles repeated requests idempotently', async () => {
    const idempotencyKey = `idem_${runId}_1`;
    const prep1 = await request('/memberships/prepare-purchase', {
      method: 'POST',
      cookie: userACookie,
      body: {
        planId: activePlanId,
        price: 1, // Tampered client price must be ignored
        amount: 1,
        status: 'active', // Tampered status must be ignored
        idempotencyKey,
      },
    });
    assert.equal(prep1.status, 201);
    assert.equal(prep1.json.data.membership.status, 'pending');
    assert.equal(prep1.json.data.payment.amount, 1799);
    assert.equal(prep1.json.data.payment.status, 'pending');
    assert.equal(prep1.json.data.reused, false);

    preparedMembershipId = prep1.json.data.membership._id;
    preparedPaymentId = prep1.json.data.payment._id;

    // Repeated request with same idempotencyKey returns existing pending record
    const prep2 = await request('/memberships/prepare-purchase', {
      method: 'POST',
      cookie: userACookie,
      body: { planId: activePlanId, idempotencyKey },
    });
    assert.equal(prep2.status, 200);
    assert.equal(prep2.json.data.reused, true);
    assert.equal(prep2.json.data.membership._id, preparedMembershipId);
    assert.equal(prep2.json.data.payment._id, preparedPaymentId);

    // Repeated request without idempotencyKey for same pending plan also reuses safely
    const prep3 = await request('/memberships/prepare-purchase', {
      method: 'POST',
      cookie: userACookie,
      body: { planId: activePlanId },
    });
    assert.equal(prep3.status, 200);
    assert.equal(prep3.json.data.reused, true);
    assert.equal(prep3.json.data.membership._id, preparedMembershipId);
  });

  it('8. Calendar-month arithmetic handles month-end and leap years accurately', () => {
    // Jan 31 + 1 month -> Feb 28 (non-leap year)
    const jan31 = new Date('2026-01-31T10:00:00.000Z');
    const feb28 = addCalendarMonths(jan31, 1);
    assert.equal(feb28.toISOString(), '2026-02-28T10:00:00.000Z');

    // Aug 31 + 1 month -> Sep 30
    const aug31 = new Date('2026-08-31T10:00:00.000Z');
    const sep30 = addCalendarMonths(aug31, 1);
    assert.equal(sep30.toISOString(), '2026-09-30T10:00:00.000Z');

    // Leap day Feb 29 2024 + 12 months -> Feb 28 2025
    const leap = new Date('2024-02-29T10:00:00.000Z');
    const nextYear = addCalendarMonths(leap, 12);
    assert.equal(nextYear.toISOString(), '2025-02-28T10:00:00.000Z');

    // Jan 31 + 12 months -> Jan 31 next year
    const jan31Next = addCalendarMonths(jan31, 12);
    assert.equal(jan31Next.toISOString(), '2027-01-31T10:00:00.000Z');
  });

  it('9. Verified payment activation sets active status, calculates dates, and is idempotent on duplicate events', async () => {
    const now = new Date();
    const expectedExpiry = addCalendarMonths(now, 1);

    const act1 = await activateMembershipFromVerifiedPayment({
      paymentId: preparedPaymentId,
      razorpayPaymentId: `pay_test_${runId}_1`,
      activationDate: now,
    });
    assert.equal(act1.alreadyActivated, false);
    assert.equal(act1.membership.status, 'active');
    assert.equal(act1.membership.startDate.toISOString(), now.toISOString());
    assert.equal(act1.membership.expiryDate.toISOString(), expectedExpiry.toISOString());
    assert.equal(act1.payment.status, 'success');

    // Duplicate payment verification event does not re-activate or duplicate membership
    const act2 = await activateMembershipFromVerifiedPayment({
      paymentId: preparedPaymentId,
      razorpayPaymentId: `pay_test_${runId}_1`,
    });
    assert.equal(act2.alreadyActivated, true);
    assert.equal(act2.membership._id.toString(), preparedMembershipId);
  });

  it('10. User views own memberships, preserves history on new purchase, and cannot view another user membership', async () => {
    // Prepare a second membership for User A so history has 2 records
    const secondPrep = await request('/memberships/prepare-purchase', {
      method: 'POST',
      cookie: userACookie,
      body: { planId: activePlanId, idempotencyKey: `idem_${runId}_2` },
    });
    assert.equal(secondPrep.status, 201);

    const myRes = await request('/memberships/my-memberships', { cookie: userACookie });
    assert.equal(myRes.status, 200);
    assert.equal(myRes.json.data.memberships.length, 2);
    // Newest first
    assert.equal(myRes.json.data.memberships[0]._id, secondPrep.json.data.membership._id);
    assert.ok(myRes.json.data.memberships[0].plan.name);

    // Owner can view single membership
    const ownDetail = await request(`/memberships/${preparedMembershipId}`, {
      cookie: userACookie,
    });
    assert.equal(ownDetail.status, 200);

    // User B cannot view User A's membership
    const otherDetail = await request(`/memberships/${preparedMembershipId}`, {
      cookie: userBCookie,
    });
    assert.equal(otherDetail.status, 403);
  });

  it('11. Admin lists memberships with pagination, status filtering, and user search', async () => {
    const filtered = await request(
      `/admin/memberships?page=1&limit=1&status=active&search=${encodeURIComponent(userAEmail)}`,
      { cookie: adminCookie }
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.json.data.memberships.length, 1);
    assert.equal(filtered.json.data.memberships[0].status, 'active');
    assert.equal(filtered.json.data.pagination.page, 1);
    assert.equal(filtered.json.data.pagination.limit, 1);
    assert.ok(filtered.json.data.pagination.total >= 1);
  });

  it('12. Expiry service detects overdue active memberships and is idempotent', async () => {
    // Create a backdated active membership for User A
    const overdue = await Membership.create({
      user: userAId,
      plan: activePlanId,
      startDate: new Date('2025-01-01T00:00:00.000Z'),
      expiryDate: new Date('2025-02-01T00:00:00.000Z'),
      status: 'active',
    });

    const run1 = await expireOverdueMemberships();
    assert.ok(run1.modifiedCount >= 1);

    const updated = await Membership.findById(overdue._id);
    assert.equal(updated.status, 'expired');
    assert.ok(updated.expiredAt);

    // Idempotent on immediate second run (and via admin manual trigger endpoint)
    const run2 = await request('/admin/memberships/expire-check', {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(run2.status, 200);
    assert.equal(run2.json.data.modifiedCount, 0);
  });

  it('13. Enforces cancellation authorization and records audit reason', async () => {
    // Normal user cannot cancel membership
    const userCancel = await request(`/admin/memberships/${preparedMembershipId}/cancel`, {
      method: 'PATCH',
      cookie: userACookie,
      body: { reason: 'User attempt' },
    });
    assert.equal(userCancel.status, 403);

    // Admin cancels active membership with reason
    const adminCancel = await request(`/admin/memberships/${preparedMembershipId}/cancel`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { reason: 'Member requested early termination' },
    });
    assert.equal(adminCancel.status, 200);
    assert.equal(adminCancel.json.data.membership.status, 'cancelled');
    assert.equal(
      adminCancel.json.data.membership.cancellationReason,
      'Member requested early termination'
    );
    assert.ok(adminCancel.json.data.membership.cancelledAt);

    // Cancelling an already cancelled membership fails cleanly
    const doubleCancel = await request(`/admin/memberships/${preparedMembershipId}/cancel`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { reason: 'Duplicate cancel' },
    });
    assert.equal(doubleCancel.status, 400);
  });
});
