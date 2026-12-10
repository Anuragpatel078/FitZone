const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: require('path').join(__dirname, '..', '.env') });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'fitzone_test_secret_key_change_in_prod';
process.env.JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';
process.env.RAZORPAY_KEY_ID = 'rzp_test_fitzone';
process.env.RAZORPAY_KEY_SECRET = 'razorpay_test_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'razorpay_webhook_test_secret';

const connectDB = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const Plan = require('../src/models/Plan');
const Membership = require('../src/models/Membership');
const Payment = require('../src/models/Payment');
const WebhookEvent = require('../src/models/WebhookEvent');
const { setRazorpayClientForTest } = require('../src/config/razorpay');
const { expireOverdueMemberships } = require('../src/services/membershipExpiry.service');

let server;
let baseUrl;
const runId = Date.now();
const password = 'Password@123';
const userAEmail = `payment.a.${runId}@fitzone.test`;
const userBEmail = `payment.b.${runId}@fitzone.test`;
const adminEmail = `payment.admin.${runId}@fitzone.test`;
const createdPlanIds = [];
const createdUserEmails = [userAEmail, userBEmail, adminEmail];
let orderSequence = 0;

function extractTokenCookie(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const raw of setCookie) {
    if (raw.startsWith('token=')) return raw.split(';')[0];
  }
  return null;
}

async function request(path, { method = 'GET', body, rawBody, cookie, headers = {} } = {}) {
  const hasBody = body !== undefined || rawBody !== undefined;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(hasBody && !rawBody ? { 'Content-Type': 'application/json' } : {}),
      ...(rawBody ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, res };
}

function hmac(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function webhookPayload(event, entity, createdAt = 1710000000) {
  return {
    event,
    created_at: createdAt,
    payload: {
      ...(entity.payment ? { payment: { entity: entity.payment } } : {}),
      ...(entity.order ? { order: { entity: entity.order } } : {}),
      ...(entity.refund ? { refund: { entity: entity.refund } } : {}),
    },
  };
}

async function createOrder(cookie, planId, idempotencyKey) {
  return request('/payments/create-order', {
    method: 'POST',
    cookie,
    body: { planId, idempotencyKey, amount: 1, currency: 'USD' },
  });
}

describe('FITZONE Phase 7 - Razorpay Payment Gateway', () => {
  let userACookie;
  let userBCookie;
  let adminCookie;
  let userAId;
  let activePlanId;
  let inactivePlanId;
  let failurePlanId;
  let firstOrder;
  let firstPaymentId;
  let firstMembershipId;
  let mockOrderCalls;
  let mockPaymentFetchCalls;
  let failNextOrderCreation = false;

  before(async () => {
    await connectDB();

    const mockRazorpay = {
      orders: {
        create: async (options) => {
          if (failNextOrderCreation) {
            failNextOrderCreation = false;
            throw new Error('Mock Razorpay outage');
          }
          mockOrderCalls.push(options);
          orderSequence += 1;
          return {
            id: `order_test_${runId}_${orderSequence}`,
            amount: options.amount,
            currency: options.currency,
          };
        },
      },
      payments: {
        fetch: async (paymentId) => {
          mockPaymentFetchCalls.push(paymentId);
          const payment = await Payment.findOne({ razorpayPaymentId: paymentId });
          const verifiedPayment =
            payment ||
            (paymentId.startsWith(`pay_valid_${runId}`)
              ? await Payment.findOne({ razorpayOrderId: firstOrder?.razorpayOrderId })
              : null);
          return {
            id: paymentId,
            order_id: verifiedPayment?.razorpayOrderId,
            amount: verifiedPayment ? Math.round(verifiedPayment.amount * 100) : 0,
            currency: verifiedPayment?.currency || 'INR',
            status: 'captured',
          };
        },
      },
    };

    mockOrderCalls = [];
    mockPaymentFetchCalls = [];
    setRazorpayClientForTest(mockRazorpay);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;

    const regA = await request('/auth/register', {
      method: 'POST',
      body: { name: 'Payment Alpha', email: userAEmail, phone: '9876500010', password },
    });
    assert.equal(regA.status, 201);
    userAId = regA.json.data.user.id;
    userACookie = extractTokenCookie(regA.res);

    const regB = await request('/auth/register', {
      method: 'POST',
      body: { name: 'Payment Beta', email: userBEmail, phone: '9876500011', password },
    });
    assert.equal(regB.status, 201);
    userBCookie = extractTokenCookie(regB.res);

    await User.create({
      name: 'Payment Admin',
      email: adminEmail,
      phone: '9876500012',
      password,
      role: 'admin',
    });
    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: adminEmail, password },
    });
    assert.equal(adminLogin.status, 200);
    adminCookie = extractTokenCookie(adminLogin.res);

    const activePlan = await Plan.create({
      name: `Payment Plan ${runId}`,
      durationInMonths: 1,
      price: 1499,
      description: 'Payment integration test plan',
      features: ['Gym access'],
      isActive: true,
    });
    activePlanId = activePlan._id.toString();
    createdPlanIds.push(activePlan._id);

    const inactivePlan = await Plan.create({
      name: `Inactive Payment Plan ${runId}`,
      durationInMonths: 1,
      price: 999,
      description: 'Inactive payment integration test plan',
      features: ['Gym access'],
      isActive: false,
    });
    inactivePlanId = inactivePlan._id.toString();
    createdPlanIds.push(inactivePlan._id);

    const failurePlan = await Plan.create({
      name: `Gateway Failure Plan ${runId}`,
      durationInMonths: 1,
      price: 1299,
      description: 'Razorpay failure integration test plan',
      features: ['Gym access'],
      isActive: true,
    });
    failurePlanId = failurePlan._id.toString();
    createdPlanIds.push(failurePlan._id);
  });

  after(async () => {
    setRazorpayClientForTest(null);
    const users = await User.find({ email: { $in: createdUserEmails } }).select('_id');
    const userIds = users.map((user) => user._id);

    await WebhookEvent.deleteMany({ payment: { $in: await Payment.distinct('_id', { user: { $in: userIds } }) } });
    await Payment.deleteMany({ user: { $in: userIds } });
    await Membership.deleteMany({ user: { $in: userIds } });
    await Plan.deleteMany({ _id: { $in: createdPlanIds } });
    await User.deleteMany({ _id: { $in: userIds } });

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close(false);
  });

  it('creates an order from the database amount and rejects inactive plans', async () => {
    const inactive = await createOrder(userACookie, inactivePlanId, `inactive_${runId}`);
    assert.equal(inactive.status, 404);

    const unauthenticated = await request('/payments/create-order', {
      method: 'POST',
      body: { planId: activePlanId, idempotencyKey: `unauth_${runId}` },
    });
    assert.equal(unauthenticated.status, 401);

    const created = await createOrder(userACookie, activePlanId, `order_${runId}`);
    assert.equal(created.status, 201);
    assert.equal(created.json.data.amount, 1499);
    assert.equal(created.json.data.amountInSubunits, 149900);
    assert.equal(created.json.data.currency, 'INR');
    assert.equal(created.json.data.keyId, process.env.RAZORPAY_KEY_ID);
    assert.equal(created.json.data.razorpaySignature, undefined);

    firstOrder = created.json.data;
    firstPaymentId = firstOrder.paymentId;
    firstMembershipId = firstOrder.membershipId;

    const stored = await Payment.findById(firstPaymentId);
    assert.equal(stored.amount, 1499);
    assert.equal(stored.razorpayOrderId, firstOrder.razorpayOrderId);
    assert.equal(mockOrderCalls.at(-1).amount, 149900);
    assert.equal(mockOrderCalls.at(-1).currency, 'INR');

    const reused = await createOrder(userACookie, activePlanId, `order_${runId}`);
    assert.equal(reused.status, 200);
    assert.equal(reused.json.data.paymentId, firstPaymentId);
    assert.equal(reused.json.data.razorpayOrderId, firstOrder.razorpayOrderId);
    assert.equal(mockOrderCalls.length, 1);
  });

  it('cleans up pending purchase records when Razorpay order creation fails', async () => {
    failNextOrderCreation = true;
    const failed = await createOrder(userACookie, failurePlanId, `gateway_failure_${runId}`);
    assert.equal(failed.status, 502);

    const orphaned = await Payment.findOne({ idempotencyKey: `gateway_failure_${runId}` });
    assert.equal(orphaned, null);
    const orphanedMembership = await Membership.findOne({
      user: userAId,
      plan: failurePlanId,
      status: 'pending',
    });
    assert.equal(orphanedMembership, null);
  });

  it('rejects verification for another user, wrong order IDs, and invalid signatures', async () => {
    const foreign = await request('/payments/verify', {
      method: 'POST',
      cookie: userBCookie,
      body: {
        razorpay_order_id: firstOrder.razorpayOrderId,
        razorpay_payment_id: `pay_foreign_${runId}`,
        razorpay_signature: 'not-a-valid-signature',
      },
    });
    assert.equal(foreign.status, 403);

    const wrongOrder = await request('/payments/verify', {
      method: 'POST',
      cookie: userACookie,
      body: {
        razorpay_order_id: `order_wrong_${runId}`,
        razorpay_payment_id: `pay_wrong_${runId}`,
        razorpay_signature: 'not-a-valid-signature',
      },
    });
    assert.equal(wrongOrder.status, 404);

    const invalidSignature = await request('/payments/verify', {
      method: 'POST',
      cookie: userACookie,
      body: {
        razorpay_order_id: firstOrder.razorpayOrderId,
        razorpay_payment_id: `pay_valid_${runId}`,
        razorpay_signature: 'invalid',
      },
    });
    assert.equal(invalidSignature.status, 400);

    const pending = await Membership.findById(firstMembershipId);
    assert.equal(pending.status, 'pending');
  });

  it('verifies a valid signature, activates once, and makes duplicate verification safe', async () => {
    const paymentId = `pay_valid_${runId}`;
    const signature = hmac(
      process.env.RAZORPAY_KEY_SECRET,
      `${firstOrder.razorpayOrderId}|${paymentId}`
    );

    const verified = await request('/payments/verify', {
      method: 'POST',
      cookie: userACookie,
      body: {
        razorpay_order_id: firstOrder.razorpayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      },
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.json.data.alreadyVerified, false);
    assert.equal(verified.json.data.membership.status, 'active');
    assert.equal(mockPaymentFetchCalls.at(-1), paymentId);

    const duplicate = await request('/payments/verify', {
      method: 'POST',
      cookie: userACookie,
      body: {
        razorpay_order_id: firstOrder.razorpayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      },
    });
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.json.data.alreadyVerified, true);
    assert.equal(await Membership.countDocuments({ _id: firstMembershipId, status: 'active' }), 1);
  });

  it('verifies the raw webhook body, ignores duplicate events, and handles failures', async () => {
    const failedOrder = await createOrder(userACookie, activePlanId, `failed_${runId}`);
    assert.equal(failedOrder.status, 201);
    const failedPaymentId = `pay_failed_${runId}`;
    const failedPayload = webhookPayload(
      'payment.failed',
      {
        payment: {
          id: failedPaymentId,
          order_id: failedOrder.json.data.razorpayOrderId,
          amount: failedOrder.json.data.amountInSubunits,
          currency: 'INR',
          error_description: 'Card declined',
        },
      },
      1710000001
    );
    const failedRaw = JSON.stringify(failedPayload);
    const failedEventId = `failed-event-${runId}`;
    const failedWebhook = await request('/payments/webhook', {
      method: 'POST',
      rawBody: failedRaw,
      headers: {
        'x-razorpay-signature': hmac(process.env.RAZORPAY_WEBHOOK_SECRET, failedRaw),
        'x-razorpay-event-id': failedEventId,
      },
    });
    assert.equal(failedWebhook.status, 200);
    assert.equal(failedWebhook.json.data.status, 'processed');

    const failedPayment = await Payment.findById(failedOrder.json.data.paymentId);
    assert.equal(failedPayment.status, 'failed');
    assert.equal(failedPayment.failureReason, 'Card declined');
    assert.equal(
      await Membership.countDocuments({ _id: failedOrder.json.data.membershipId, status: 'pending' }),
      1
    );

    const duplicateWebhook = await request('/payments/webhook', {
      method: 'POST',
      rawBody: failedRaw,
      headers: {
        'x-razorpay-signature': hmac(process.env.RAZORPAY_WEBHOOK_SECRET, failedRaw),
        'x-razorpay-event-id': failedEventId,
      },
    });
    assert.equal(duplicateWebhook.status, 200);
    assert.equal(duplicateWebhook.json.data.duplicate, true);

    const invalidRaw = JSON.stringify(failedPayload);
    const invalidWebhook = await request('/payments/webhook', {
      method: 'POST',
      rawBody: invalidRaw,
      headers: {
        'x-razorpay-signature': 'invalid',
        'x-razorpay-event-id': `invalid-event-${runId}`,
      },
    });
    assert.equal(invalidWebhook.status, 400);
  });

  it('activates from a signed captured webhook and preserves membership history on refunds', async () => {
    const webhookOrder = await createOrder(userACookie, activePlanId, `webhook_${runId}`);
    assert.equal(webhookOrder.status, 201);
    const paymentId = `pay_webhook_${runId}`;
    const capturedPayload = webhookPayload(
      'payment.captured',
      {
        payment: {
          id: paymentId,
          order_id: webhookOrder.json.data.razorpayOrderId,
          amount: webhookOrder.json.data.amountInSubunits,
          currency: 'INR',
        },
      },
      1710000002
    );
    const capturedRaw = JSON.stringify(capturedPayload);
    const captured = await request('/payments/webhook', {
      method: 'POST',
      rawBody: capturedRaw,
      headers: {
        'x-razorpay-signature': hmac(process.env.RAZORPAY_WEBHOOK_SECRET, capturedRaw),
        'x-razorpay-event-id': `captured-event-${runId}`,
      },
    });
    assert.equal(captured.status, 200);

    const activatedPayment = await Payment.findById(webhookOrder.json.data.paymentId);
    assert.equal(activatedPayment.status, 'success');
    assert.equal(activatedPayment.razorpayPaymentId, paymentId);
    assert.equal(
      await Membership.countDocuments({ _id: webhookOrder.json.data.membershipId, status: 'active' }),
      1
    );

    const refundCreatedPayload = webhookPayload(
      'refund.created',
      {
        refund: {
          id: `rfnd_created_${runId}`,
          payment_id: paymentId,
          amount: webhookOrder.json.data.amountInSubunits,
        },
      },
      1710000003
    );
    const refundCreatedRaw = JSON.stringify(refundCreatedPayload);
    const refundCreated = await request('/payments/webhook', {
      method: 'POST',
      rawBody: refundCreatedRaw,
      headers: {
        'x-razorpay-signature': hmac(process.env.RAZORPAY_WEBHOOK_SECRET, refundCreatedRaw),
        'x-razorpay-event-id': `refund-created-event-${runId}`,
      },
    });
    assert.equal(refundCreated.status, 200);

    const refundProcessedPayload = webhookPayload(
      'refund.processed',
      {
        refund: {
          id: `rfnd_processed_${runId}`,
          payment_id: paymentId,
          amount: webhookOrder.json.data.amountInSubunits,
        },
      },
      1710000004
    );
    const refundProcessedRaw = JSON.stringify(refundProcessedPayload);
    const refundProcessed = await request('/payments/webhook', {
      method: 'POST',
      rawBody: refundProcessedRaw,
      headers: {
        'x-razorpay-signature': hmac(process.env.RAZORPAY_WEBHOOK_SECRET, refundProcessedRaw),
        'x-razorpay-event-id': `refund-processed-event-${runId}`,
      },
    });
    assert.equal(refundProcessed.status, 200);

    const refundedPayment = await Payment.findById(webhookOrder.json.data.paymentId);
    assert.equal(refundedPayment.status, 'refunded');
    assert.equal(refundedPayment.refundStatus, 'processed');
    assert.equal(refundedPayment.refundAmount, 1499);
    assert.ok(refundedPayment.refundedAt);

    const membershipHistory = await Membership.findById(webhookOrder.json.data.membershipId);
    assert.equal(membershipHistory.status, 'cancelled');
    assert.equal(membershipHistory.cancellationReason, 'Cancelled following processed payment refund');
  });

  it('returns payment history to owners, protects other users, and supports admin listing', async () => {
    const ownerHistory = await request('/payments/my?page=1&limit=10', {
      cookie: userACookie,
    });
    assert.equal(ownerHistory.status, 200);
    assert.ok(ownerHistory.json.data.payments.length >= 3);
    assert.ok(ownerHistory.json.data.payments.every((payment) => payment.user.toString() === userAId));

    const ownPayment = await request(`/payments/${firstPaymentId}`, {
      cookie: userACookie,
    });
    assert.equal(ownPayment.status, 200);

    const foreignPayment = await request(`/payments/${firstPaymentId}`, {
      cookie: userBCookie,
    });
    assert.equal(foreignPayment.status, 403);

    const adminList = await request(
      `/admin/payments?page=1&limit=10&status=success&search=${encodeURIComponent(userAEmail)}`,
      { cookie: adminCookie }
    );
    assert.equal(adminList.status, 200);
    assert.ok(adminList.json.data.payments.length >= 1);
    assert.ok(adminList.json.data.payments.every((payment) => payment.status === 'success'));

    const userAdminList = await request('/admin/payments', { cookie: userACookie });
    assert.equal(userAdminList.status, 403);
  });

  it('expires overdue active memberships without expiring pending memberships', async () => {
    const pending = await Membership.create({
      user: userAId,
      plan: activePlanId,
      startDate: new Date('2020-01-01T00:00:00.000Z'),
      expiryDate: new Date('2020-02-01T00:00:00.000Z'),
      status: 'pending',
    });
    const overdue = await Membership.create({
      user: userAId,
      plan: activePlanId,
      startDate: new Date('2020-01-01T00:00:00.000Z'),
      expiryDate: new Date('2020-02-01T00:00:00.000Z'),
      status: 'active',
    });

    const result = await expireOverdueMemberships();
    assert.ok(result.modifiedCount >= 1);
    assert.equal((await Membership.findById(pending._id)).status, 'pending');
    assert.equal((await Membership.findById(overdue._id)).status, 'expired');

    const secondRun = await expireOverdueMemberships();
    assert.equal(secondRun.modifiedCount, 0);
  });
});
