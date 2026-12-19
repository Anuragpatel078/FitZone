import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "crypto";
import test from "node:test";
import {
  authorizeRoles,
  protect,
} from "../middleware/auth.middleware.js";
import { requireCsrfToken } from "../middleware/csrf.middleware.js";
import checkoutRoutes from "../routes/v1/checkout.routes.js";
import v1Routes from "../routes/v1/index.js";
import {
  createPaymentVerificationService,
} from "../services/paymentVerification.service.js";
import {
  createRazorpayOrderProvider,
} from "../services/razorpayOrder.service.js";
import {
  parsePaymentVerificationRequest,
  validatePaymentVerificationRequest,
} from "../validators/paymentVerification.validator.js";

const userId = "member-001";
const otherUserId = "member-002";
const paymentRecordId = "payment-record-001";
const membershipId = "membership-001";
const orderId = "order_valid123";
const paymentId = "pay_valid456";
const keySecret = "razorpay-test-secret";
const paymentAmount = 999;
const amountInPaise = 99900;

const createSignature = (
  signatureOrderId = orderId,
  signaturePaymentId = paymentId,
) =>
  crypto
    .createHmac("sha256", keySecret)
    .update(`${signatureOrderId}|${signaturePaymentId}`)
    .digest("hex");

const request = (overrides = {}) => ({
  userId,
  orderId,
  paymentId,
  signature: createSignature(),
  ...overrides,
});

const createQuery = (resolve) => ({
  select() {
    return this;
  },
  session() {
    return this;
  },
  lean() {
    return Promise.resolve().then(resolve);
  },
});

const createHarness = ({
  payment: paymentOverrides = {},
  overlap = null,
  membership: membershipOverrides = {},
  providerPayment: providerPaymentOverrides = {},
  providerError,
  transactionError,
  payments: extraPayments = [],
  verificationSecret = keySecret,
  paymentUpdateError = null,
  transactionRetries = 0,
} = {}) => {
  const state = {
    payment: {
      _id: paymentRecordId,
      user: userId,
      membership: membershipId,
      amount: paymentAmount,
      currency: "INR",
      status: "pending",
      razorpayOrderId: orderId,
      ...paymentOverrides,
    },
    payments: [],
    membership: {
      _id: membershipId,
      user: userId,
      status: "pending",
      startDate: new Date("2020-01-01"),
      endDate: new Date("2020-01-31"),
      membershipPlan: "plan",
      ...membershipOverrides,
    },
    membershipUpdates: [],
    providerCalls: [],
    invoiceCalls: [],
    invoices: new Map(),
    sessionStarts: 0,
    transactionRuns: 0,
    providerPayment: { ...providerPaymentOverrides },
    providerError,
    transactionError,
    transactionRetries,
    providerCallsDuringTransaction: 0,
  };
  state.payments = [state.payment, ...extraPayments];

  const matchesPayment = (candidate, filter) => {
    if (filter.user !== undefined && candidate.user !== filter.user) {
      return false;
    }

    if (
      filter.razorpayOrderId !== undefined
      && candidate.razorpayOrderId !== filter.razorpayOrderId
    ) {
      return false;
    }

    if (
      filter.razorpayPaymentId !== undefined
      && candidate.razorpayPaymentId !== filter.razorpayPaymentId
    ) {
      return false;
    }

    if (filter._id !== undefined && candidate._id !== filter._id) {
      return false;
    }

    return true;
  };

  const PaymentModel = {
    findOne(filter) {
      return createQuery(() =>
        state.payments.find((candidate) =>
          matchesPayment(candidate, filter)
        ) ?? null
      );
    },
    findOneAndUpdate(filter, update) {
      return createQuery(() => {
        if (paymentUpdateError) {
          throw paymentUpdateError;
        }

        const candidate = state.payments.find((item) =>
          matchesPayment(item, filter)
          && item.status === filter.status
          && (
            !filter.$or
            || filter.$or.some((condition) =>
              condition.razorpayPaymentId?.$exists === false
                ? item.razorpayPaymentId === undefined
                : item.razorpayPaymentId === condition.razorpayPaymentId
            )
          )
        );

        if (!candidate) {
          return null;
        }

        Object.assign(candidate, update.$set);
        return candidate;
      });
    },
  };

  const MembershipModel = {
    findOne(filter) {
      return createQuery(() => {
        if (!filter._id) return overlap;
        const candidate = state.membership;

        if (
          candidate._id !== filter._id
          || candidate.user !== filter.user
          || candidate.status !== filter.status
        ) {
          return null;
        }

        return candidate;
      });
    },
    async updateOne(filter, update) {
      const candidate = state.membership;
      const matched =
        candidate._id === filter._id
        && candidate.user === filter.user
        && candidate.status === filter.status;

      state.membershipUpdates.push({ filter, update, matched });

      if (!matched) {
        return { matchedCount: 0, modifiedCount: 0 };
      }

      Object.assign(candidate, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    },
  };

  const transactionContext = new AsyncLocalStorage();
  let transactionQueue = Promise.resolve();
  const mongooseInstance = {
    async startSession() {
      state.sessionStarts += 1;

      return {
        async withTransaction(callback) {
          state.transactionRuns += 1;

          if (state.transactionError) {
            throw state.transactionError;
          }

          let release;
          const previousTransaction = transactionQueue;
          transactionQueue = new Promise((resolve) => {
            release = resolve;
          });
          await previousTransaction;

          try {
            let retries = state.transactionRetries;

            while (true) {
              const paymentBefore = { ...state.payment };
              const membershipBefore = { ...state.membership };
              const previousMembershipUpdateCount =
                state.membershipUpdates.length;

              await transactionContext.run(true, callback);

              if (retries < 1) {
                break;
              }

              retries -= 1;
              state.transactionRuns += 1;
              for (const key of Object.keys(state.payment)) {
                if (!Object.hasOwn(paymentBefore, key)) {
                  delete state.payment[key];
                }
              }
              for (const key of Object.keys(state.membership)) {
                if (!Object.hasOwn(membershipBefore, key)) {
                  delete state.membership[key];
                }
              }
              Object.assign(state.payment, paymentBefore);
              Object.assign(state.membership, membershipBefore);
              state.membershipUpdates.length =
                previousMembershipUpdateCount;
            }
          } finally {
            release();
          }
        },
        async endSession() {},
      };
    },
  };

  const paymentProvider = {
    async fetchPayment(args) {
      state.providerCalls.push(args);
      if (transactionContext.getStore()) {
        state.providerCallsDuringTransaction += 1;
      }

      if (state.providerError) {
        throw state.providerError;
      }

      return {
        id: paymentId,
        orderId,
        amount: amountInPaise,
        currency: "INR",
        status: "captured",
        captured: true,
        ...state.providerPayment,
      };
    },
  };
  const invoiceService = {
    async ensureInvoiceForPayment({ paymentId: requestedPaymentId }) {
      state.invoiceCalls.push(requestedPaymentId);
      if (!state.invoices.has(requestedPaymentId)) {
        state.invoices.set(requestedPaymentId, {
          invoiceNumber: "FZ-2026-ABCDEF123456",
        });
      }

      return state.invoices.get(requestedPaymentId);
    },
  };

  const service = createPaymentVerificationService({
    PaymentModel,
    MembershipModel,
    mongooseInstance,
    paymentProvider,
    invoiceService,
    keySecret: verificationSecret,
    now: () => Date.UTC(2026, 1, 1),
  });

  return { service, state };
};

test("verification route is member-only, CSRF protected, no-store, and registered", () => {
  const authorize = (user) => {
    let receivedError;
    authorizeRoles("user")({ user }, {}, (error) => {
      receivedError = error;
    });

    return receivedError;
  };

  assert.equal(authorize({ role: "user" }), undefined);
  assert.equal(authorize({ role: "owner" }).statusCode, 403);
  assert.equal(authorize(null).statusCode, 401);

  const routeLayer = checkoutRoutes.stack.find(
    (layer) => layer.route?.path === "/verify"
  );
  assert.ok(routeLayer);
  assert.deepEqual(Object.keys(routeLayer.route.methods), ["post"]);
  assert.equal(routeLayer.route.stack[0].handle, protect);
  assert.equal(
    routeLayer.route.stack.some(
      (layer) => layer.handle === requireCsrfToken
    ),
    true
  );
  assert.equal(
    routeLayer.route.stack.some(
      (layer) => layer.handle === validatePaymentVerificationRequest
    ),
    true
  );
  assert.equal(
    checkoutRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === checkoutRoutes),
    true
  );
});

test("verification request accepts only Razorpay IDs and signature", () => {
  const payload = {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: createSignature(),
  };

  assert.deepEqual(parsePaymentVerificationRequest(payload), {
    orderId,
    paymentId,
    signature: payload.razorpay_signature,
  });

  assert.throws(
    () => parsePaymentVerificationRequest({
      ...payload,
      amount: amountInPaise,
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parsePaymentVerificationRequest({
      ...payload,
      userId,
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parsePaymentVerificationRequest({
      ...payload,
      razorpay_order_id: "not-an-order",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parsePaymentVerificationRequest({
      ...payload,
      razorpay_signature: "not-a-signature",
    }),
    { statusCode: 400 }
  );
});

test("valid HMAC and captured provider payment complete payment and activate membership", async () => {
  const { service, state } = createHarness();

  const result = await service.verifyPayment(request());

  assert.deepEqual(result, {
    membershipId,
    paymentId,
    invoiceNumber: "FZ-2026-ABCDEF123456",
    replayed: false,
  });
  assert.equal(state.payment.status, "completed");
  assert.equal(state.payment.razorpayPaymentId, paymentId);
  assert.equal(state.membership.status, "active");
  assert.equal(state.membershipUpdates.length, 1);
  assert.equal(state.providerCalls.length, 1);
  assert.equal(state.invoiceCalls.length, 1);
});

test("captured webhook reconciliation uses the same atomic payment finalizer", async () => {
  const { service, state } = createHarness();

  const result = await service.reconcileWebhookPayment({
    event: "payment.captured",
    eventPayment: {
      paymentId,
      orderId,
      amount: amountInPaise,
      currency: "INR",
    },
  });

  assert.deepEqual(result, { outcome: "payment_completed" });
  assert.equal(state.providerCalls.length, 1);
  assert.equal(state.payment.status, "completed");
  assert.equal(state.payment.razorpayPaymentId, paymentId);
  assert.equal(state.membership.status, "active");
  assert.equal(state.membershipUpdates.length, 1);
});

test("webhook amount and currency mismatches cannot reach provider finalization", async () => {
  for (const eventPayment of [
    { amount: amountInPaise + 100 },
    { currency: "USD" },
  ]) {
    const { service, state } = createHarness();

    await assert.rejects(
      service.reconcileWebhookPayment({
        event: "payment.captured",
        eventPayment: {
          paymentId,
          orderId,
          amount: amountInPaise,
          currency: "INR",
          ...eventPayment,
        },
      }),
      { statusCode: 409 }
    );

    assert.equal(state.providerCalls.length, 0);
    assert.equal(state.invoiceCalls.length, 0);
    assert.equal(state.payment.status, "pending");
    assert.equal(state.membership.status, "pending");
  }
});

test("failed then captured webhook events remain retryable and complete only on capture", async () => {
  const { service, state } = createHarness({
    providerPayment: { status: "failed", captured: false },
  });

  const failedResult = await service.reconcileWebhookPayment({
    event: "payment.failed",
    eventPayment: {
      paymentId,
      orderId,
      amount: amountInPaise,
      currency: "INR",
    },
  });

  assert.deepEqual(failedResult, { outcome: "payment_failed" });
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
  assert.equal(state.invoiceCalls.length, 0);

  state.providerPayment = {};
  const capturedResult = await service.reconcileWebhookPayment({
    event: "payment.captured",
    eventPayment: {
      paymentId,
      orderId,
      amount: amountInPaise,
      currency: "INR",
    },
  });

  assert.deepEqual(capturedResult, { outcome: "payment_completed" });
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
  assert.equal(state.membershipUpdates.length, 1);
  assert.equal(state.invoiceCalls.length, 1);
});

test("late failed event never overwrites a completed payment or active membership", async () => {
  const { service, state } = createHarness();
  await service.verifyPayment(request());

  const result = await service.reconcileWebhookPayment({
    event: "payment.failed",
    eventPayment: {
      paymentId,
      orderId,
      amount: amountInPaise,
      currency: "INR",
    },
  });

  assert.deepEqual(result, {
    outcome: "payment_already_completed",
  });
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
  assert.equal(state.membershipUpdates.length, 1);
});

test("webhook transaction failures return a retryable error and can be retried", async () => {
  const transactionError = Object.assign(
    new Error("temporary transaction failure"),
    { code: 112 }
  );
  const { service, state } = createHarness({ transactionError });
  const event = {
    event: "payment.captured",
    eventPayment: {
      paymentId,
      orderId,
      amount: amountInPaise,
      currency: "INR",
    },
  };

  await assert.rejects(
    service.reconcileWebhookPayment(event),
    { code: 112 }
  );
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");

  state.transactionError = null;
  assert.deepEqual(
    await service.reconcileWebhookPayment(event),
    { outcome: "payment_completed" }
  );
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
});

test("temporary provider lookup failure leaves webhook retryable", async () => {
  const providerError = Object.assign(
    new Error("temporary provider outage"),
    { statusCode: 503 }
  );
  const { service, state } = createHarness({ providerError });
  const event = {
    event: "payment.captured",
    eventPayment: {
      paymentId,
      orderId,
      amount: amountInPaise,
      currency: "INR",
    },
  };

  await assert.rejects(
    service.reconcileWebhookPayment(event),
    { statusCode: 503 }
  );
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");

  state.providerError = null;
  assert.deepEqual(
    await service.reconcileWebhookPayment(event),
    { outcome: "payment_completed" }
  );
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
});

test("invalid signatures do not call the provider or mutate payment and membership", async () => {
  const { service, state } = createHarness();

  await assert.rejects(
    service.verifyPayment(request({ signature: "a".repeat(64) })),
    { statusCode: 400 }
  );

  assert.equal(state.providerCalls.length, 0);
  assert.equal(state.invoiceCalls.length, 0);
  assert.equal(state.sessionStarts, 0);
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
});

test("missing verification credentials fail closed without provider or database writes", async () => {
  const { service, state } = createHarness({ verificationSecret: null });

  await assert.rejects(
    service.verifyPayment(request()),
    { statusCode: 503 }
  );

  assert.equal(state.providerCalls.length, 0);
  assert.equal(state.sessionStarts, 0);
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
});

test("wrong users and order IDs cannot retrieve or verify another checkout", async () => {
  const { service, state } = createHarness();

  await assert.rejects(
    service.verifyPayment(request({ userId: otherUserId })),
    { statusCode: 404 }
  );
  await assert.rejects(
    service.verifyPayment({
      ...request(),
      orderId: "order_wrong999",
      signature: createSignature("order_wrong999", paymentId),
    }),
    { statusCode: 404 }
  );

  assert.equal(state.providerCalls.length, 0);
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
});

test("provider amount or currency mismatch never activates membership", async () => {
  for (const providerPayment of [
    { amount: amountInPaise + 100 },
    { currency: "USD" },
    { orderId: "order_other123" },
    { id: "pay_other456" },
  ]) {
    const { service, state } = createHarness({ providerPayment });

    await assert.rejects(
      service.verifyPayment(request()),
      { statusCode: 409 }
    );
    assert.equal(state.payment.status, "pending");
    assert.equal(state.membership.status, "pending");
    assert.equal(state.invoiceCalls.length, 0);
    assert.equal(state.sessionStarts, 0);
  }
});

test("uncaptured and failed provider payments remain pending", async () => {
  for (const providerPayment of [
    { status: "authorized", captured: false },
    { status: "failed", captured: false },
  ]) {
    const { service, state } = createHarness({ providerPayment });

    await assert.rejects(
      service.verifyPayment(request()),
      { statusCode: 409 }
    );
    assert.equal(state.payment.status, "pending");
    assert.equal(state.membership.status, "pending");
    assert.equal(state.invoiceCalls.length, 0);
    assert.equal(state.sessionStarts, 0);
  }
});

test("provider failure leaves payment and membership unchanged", async () => {
  const providerError = Object.assign(
    new Error("provider unavailable"),
    { statusCode: 503 }
  );
  const { service, state } = createHarness({ providerError });

  await assert.rejects(
    service.verifyPayment(request()),
    { statusCode: 503 }
  );

  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
  assert.equal(state.sessionStarts, 0);
});

test("duplicate verification is idempotent and only activates once", async () => {
  const { service, state } = createHarness();

  const firstResult = await service.verifyPayment(request());
  const replayResult = await service.verifyPayment(request());

  assert.equal(firstResult.replayed, false);
  assert.equal(replayResult.replayed, true);
  assert.equal(replayResult.membershipId, membershipId);
  assert.equal(state.providerCalls.length, 1);
  assert.equal(state.invoiceCalls.length, 2);
  assert.equal(state.invoices.size, 1);
  assert.equal(state.membershipUpdates.length, 1);
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
});

test("retrying a verified payment recovers its missing invoice without another provider call", async () => {
  const { service, state } = createHarness({
    payment: {
      status: "completed",
      razorpayPaymentId: paymentId,
    },
    membership: { status: "active" },
  });

  const result = await service.verifyPayment(request());

  assert.equal(result.invoiceNumber, "FZ-2026-ABCDEF123456");
  assert.equal(result.replayed, true);
  assert.equal(state.providerCalls.length, 0);
  assert.equal(state.invoiceCalls.length, 1);
  assert.equal(state.membershipUpdates.length, 0);
});

test("concurrent duplicate verification cannot double-activate membership", async () => {
  const { service, state } = createHarness();

  const results = await Promise.all([
    service.verifyPayment(request()),
    service.verifyPayment(request()),
  ]);

  assert.deepEqual(
    results.map((result) => result.replayed).sort(),
    [false, true]
  );
  assert.equal(state.membershipUpdates.length, 1);
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
});

test("frontend verification and webhook finalization race through one activation", async () => {
  const { service, state } = createHarness();

  const [frontendResult, webhookResult] = await Promise.all([
    service.verifyPayment(request()),
    service.reconcileWebhookPayment({
      event: "payment.captured",
      eventPayment: {
        paymentId,
        orderId,
        amount: amountInPaise,
        currency: "INR",
      },
    }),
  ]);

  assert.equal(frontendResult.membershipId, membershipId);
  assert.deepEqual(webhookResult, { outcome: "payment_completed" });
  assert.equal(state.membershipUpdates.length, 1);
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
  assert.equal(state.providerCallsDuringTransaction, 0);
});

test("Mongo transaction callback retry does not repeat external provider calls", async () => {
  const { service, state } = createHarness({ transactionRetries: 1 });

  const result = await service.verifyPayment(request());

  assert.equal(result.replayed, false);
  assert.equal(state.transactionRuns, 2);
  assert.equal(state.providerCalls.length, 1);
  assert.equal(state.providerCallsDuringTransaction, 0);
  assert.equal(state.membershipUpdates.length, 1);
  assert.equal(state.payment.status, "completed");
  assert.equal(state.membership.status, "active");
});

test("duplicate payment-ID index violations fail without activating a membership", async () => {
  const duplicateKeyError = Object.assign(
    new Error("duplicate payment ID index"),
    { code: 11000 }
  );
  const { service, state } = createHarness({
    paymentUpdateError: duplicateKeyError,
  });

  await assert.rejects(
    service.verifyPayment(request()),
    { statusCode: 409 }
  );

  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
  assert.equal(state.membershipUpdates.length, 0);
});

test("a provider payment ID already assigned elsewhere is rejected", async () => {
  const { service, state } = createHarness({
    payments: [{
      _id: "other-payment-record",
      user: otherUserId,
      membership: "other-membership",
      amount: paymentAmount,
      currency: "INR",
      status: "completed",
      razorpayOrderId: "order_other123",
      razorpayPaymentId: paymentId,
    }],
  });

  await assert.rejects(
    service.verifyPayment(request()),
    { statusCode: 409 }
  );

  assert.equal(state.providerCalls.length, 0);
  assert.equal(state.invoiceCalls.length, 0);
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
});

test("unsupported transactions fail closed without applying payment", async () => {
  const transactionError = Object.assign(
    new Error("Transaction numbers are only allowed on a replica set member or mongos"),
    { code: 20 }
  );
  const { service, state } = createHarness({ transactionError });

  await assert.rejects(
    service.verifyPayment(request()),
    { statusCode: 503 }
  );

  assert.equal(state.payment.status, "pending");
  assert.equal(state.membership.status, "pending");
});

test("Razorpay payment lookup uses server credentials and returns a safe field allowlist", async () => {
  let requestUrl;
  let requestOptions;
  const provider = createRazorpayOrderProvider({
    keyId: "rzp_test_public",
    keySecret,
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          id: paymentId,
          order_id: orderId,
          amount: amountInPaise,
          currency: "INR",
          status: "captured",
          captured: true,
          email: "private@example.test",
          notes: { secret: "not returned" },
        }),
      };
    },
  });

  const result = await provider.fetchPayment({ paymentId });

  assert.equal(
    requestUrl,
    `https://api.razorpay.com/v1/payments/${paymentId}`
  );
  assert.equal(requestOptions.method, "GET");
  assert.equal(requestOptions.headers.Authorization.startsWith("Basic "), true);
  assert.deepEqual(result, {
    id: paymentId,
    orderId,
    amount: amountInPaise,
    currency: "INR",
    status: "captured",
    captured: true,
  });

  const unconfiguredProvider = createRazorpayOrderProvider({
    keyId: null,
    keySecret: null,
    fetchImpl: async () => assert.fail("Unconfigured provider must not run."),
  });
  await assert.rejects(
    unconfiguredProvider.fetchPayment({ paymentId }),
    { statusCode: 503 }
  );
});

test("late capture starts full term at activation and replay preserves dates", async () => {
  const { service, state } = createHarness();
  await service.verifyPayment(request());
  await service.verifyPayment(request());
  assert.deepEqual(state.membership.startDate, new Date("2026-02-01"));
  assert.deepEqual(state.membership.endDate, new Date("2026-03-03"));
  assert.equal(state.membershipUpdates.length, 1);
});

test("conflicting capture retains provider reference for review without activation", async () => {
  const { service, state } = createHarness({ overlap: { _id: "other" } });
  for (let retry = 0; retry < 2; retry++) {
    await assert.rejects(service.verifyPayment(request()),
      { statusCode: 409, message: /reconciliation/ });
  }
  assert.equal(state.payment.razorpayPaymentId, paymentId);
  assert.equal(state.payment.reconciliationRequired, true);
  assert.equal(state.payment.status, "pending");
  assert.equal(state.membershipUpdates.length, 0);
  assert.equal(state.invoiceCalls.length, 0);
});
