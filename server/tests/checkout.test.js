import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import {
  authorizeRoles,
  protect,
} from "../middleware/auth.middleware.js";
import { requireCsrfToken } from "../middleware/csrf.middleware.js";
import checkoutRoutes from "../routes/v1/checkout.routes.js";
import v1Routes from "../routes/v1/index.js";
import {
  createCheckoutService,
} from "../services/checkout.service.js";
import {
  createRazorpayOrderProvider,
} from "../services/razorpayOrder.service.js";
import {
  parseCheckoutOrderRequest,
  validateCheckoutOrderRequest,
} from "../validators/checkout.validator.js";

const userId = new mongoose.Types.ObjectId();
const gymId = new mongoose.Types.ObjectId();
const planId = new mongoose.Types.ObjectId();
const membershipId = new mongoose.Types.ObjectId();
const idempotencyKey = "checkout-request-123456";

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
    return this;
  },
  sort(sort) {
    handlers.sort?.(sort);
    return this;
  },
  limit(limit) {
    handlers.limit?.(limit);
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

const createPlan = (overrides = {}) => ({
  _id: planId,
  name: "Strength 30",
  duration: 30,
  price: 999,
  gym: gymId,
  isPublished: true,
  ...overrides,
});

const createCheckoutModels = ({
  plan = createPlan(),
  gyms = [{ _id: gymId }],
  activeMembership = null,
  pendingMembership = null,
  recoveredPendingMembership = null,
  membershipCreateError = null,
  paymentByIdempotencyKey = null,
  pendingPayment = null,
  recoveredPendingPayment = null,
  paymentCreateError = null,
} = {}) => {
  const state = {
    membershipCreates: [],
    membershipUpdates: [],
    membershipDeletes: [],
    paymentCreates: [],
    paymentUpdates: [],
    paymentFindOneAndUpdates: [],
    planQueries: [],
    pendingMembershipReads: 0,
    pendingPaymentReads: 0,
    membershipCreateCalls: 0,
    paymentCreateCalls: 0,
  };

  const models = {
    GymModel: {
      find: () => createQuery(gyms),
    },
    MembershipPlanModel: {
      findOne(query) {
        state.planQueries.push(query);
        return createQuery(
          query.isPublished === true && plan?.isPublished !== true
            ? null
            : plan
        );
      },
    },
    MembershipModel: {
      findOne(query) {
        if (Object.hasOwn(query, "_id")) {
          return createQuery(
            query._id === membershipId
              ? { _id: membershipId }
              : null
          );
        }

        if (query.status === "active") {
          assert.equal(query.gym, gymId);
          assert.equal(query.user, userId);
          assert.equal(query.membershipPlan, planId);
          assert.ok(query.startDate.$lt > query.endDate.$gt);
          return createQuery(activeMembership);
        }
        if (Object.hasOwn(query, "membershipPlan")) {
          const membership =
            state.pendingMembershipReads++ === 0
              ? pendingMembership
              : recoveredPendingMembership ?? pendingMembership;
          return createQuery(membership);
        }

        return createQuery(null);
      },
      async create(fields) {
        state.membershipCreateCalls += 1;

        if (membershipCreateError) {
          throw membershipCreateError;
        }

        state.membershipCreates.push(fields);
        return {
          _id: membershipId,
          ...fields,
        };
      },
      async updateOne(filter, update) {
        state.membershipUpdates.push({ filter, update });
      },
      async deleteOne(filter) {
        state.membershipDeletes.push(filter);
      },
    },
    PaymentModel: {
      findOne(query) {
        if (Object.hasOwn(query, "idempotencyKey")) {
          return createQuery(paymentByIdempotencyKey);
        }

        if (Object.hasOwn(query, "membership")) {
          const payment =
            state.pendingPaymentReads++ === 0
              ? pendingPayment
              : recoveredPendingPayment ?? pendingPayment;
          return createQuery(payment);
        }

        return createQuery(null);
      },
      async create(fields) {
        state.paymentCreateCalls += 1;

        if (paymentCreateError) {
          throw paymentCreateError;
        }

        state.paymentCreates.push(fields);
        return {
          _id: new mongoose.Types.ObjectId(),
          ...fields,
        };
      },
      findOneAndUpdate(filter, update) {
        state.paymentFindOneAndUpdates.push({ filter, update });
        return createQuery({
          _id: new mongoose.Types.ObjectId(),
          ...state.paymentCreates.at(-1),
          ...update.$set,
        });
      },
      async updateOne(filter, update) {
        state.paymentUpdates.push({ filter, update });
      },
      async deleteOne() {},
      async exists() {
        return null;
      },
    },
  };

  return { models, state };
};

const createOrderProvider = (overrides = {}) => ({
  isConfigured: () => true,
  getPublicKeyId: () => "rzp_test_public_key",
  createOrder: async ({ amount, currency, receipt }) => ({
    id: `order_${receipt.slice(0, 8)}`,
    amount,
    currency,
  }),
  ...overrides,
});

test("checkout is authenticated, member-only, CSRF protected, no-store, and order-only", () => {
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
  assert.equal(
    checkoutRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  const checkoutRoute = checkoutRoutes.stack.find(
    (layer) => layer.route
  );
  assert.equal(checkoutRoute.route.path, "/orders");
  assert.deepEqual(Object.keys(checkoutRoute.route.methods), ["post"]);
  assert.equal(checkoutRoute.route.stack[0].handle, protect);
  assert.equal(
    checkoutRoute.route.stack.some(
      (layer) => layer.handle === requireCsrfToken
    ),
    true
  );
  assert.equal(
    checkoutRoute.route.stack.some(
      (layer) => layer.handle === validateCheckoutOrderRequest
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === checkoutRoutes),
    true
  );
});

test("checkout request accepts only a validated plan ID and idempotency header", () => {
  assert.deepEqual(
    parseCheckoutOrderRequest({ planId: planId.toString() }, idempotencyKey),
    {
      planId: planId.toString(),
      idempotencyKey,
    }
  );

  assert.throws(
    () => parseCheckoutOrderRequest({
      planId: planId.toString(),
      amount: 1,
    }, idempotencyKey),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseCheckoutOrderRequest({
      planId: planId.toString(),
      userId: userId.toString(),
    }, idempotencyKey),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseCheckoutOrderRequest({ planId: "invalid" }, idempotencyKey),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseCheckoutOrderRequest({ planId: planId.toString() }, "short"),
    { statusCode: 400 }
  );
});

test("checkout resolves price from the active database plan and persists pending records", async () => {
  const { models, state } = createCheckoutModels();
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider(),
  });

  const result = await service.createOrder({
    userId,
    planId: planId.toString(),
    idempotencyKey,
    amount: 1,
    duration: 1,
    paymentStatus: "completed",
  });

  assert.deepEqual(state.planQueries[0], {
    _id: planId.toString(),
    gym: gymId,
    isActive: true,
    isPublished: true,
  });
  assert.deepEqual(state.planQueries[1], state.planQueries[0]);
  assert.equal(state.membershipCreates.length, 1);
  assert.equal(state.membershipCreates[0].user, userId);
  assert.equal(state.membershipCreates[0].status, "pending");
  assert.equal(state.membershipCreates[0].membershipPlan, planId);
  assert.equal(state.paymentCreates.length, 1);
  assert.equal(state.paymentCreates[0].amount, 999);
  assert.equal(state.paymentCreates[0].currency, "INR");
  assert.equal(state.paymentCreates[0].status, "pending");
  assert.equal(state.paymentCreates[0].idempotencyKey, idempotencyKey);
  assert.equal(state.paymentFindOneAndUpdates[0].update.$set.razorpayOrderId.startsWith("order_"), true);
  assert.deepEqual(result, {
    order: {
      id: result.order.id,
      amount: 99900,
      currency: "INR",
      keyId: "rzp_test_public_key",
    },
    replayed: false,
  });
  assert.equal(state.membershipUpdates.length, 0);
  assert.equal(
    state.paymentUpdates.some(({ update }) =>
      update.$set.status === "completed"
    ),
    false
  );
});

test("missing Razorpay configuration fails before membership or payment writes", async () => {
  const { models, state } = createCheckoutModels();
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider({
      isConfigured: () => false,
      getPublicKeyId: () => null,
      createOrder: async () => assert.fail("Provider must not be called."),
    }),
  });

  await assert.rejects(
    service.createOrder({ userId, planId: planId.toString(), idempotencyKey }),
    {
      statusCode: 503,
      message: /payment service is not configured/i,
    }
  );
  assert.equal(state.membershipCreates.length, 0);
  assert.equal(state.paymentCreates.length, 0);
});

test("invalid and unavailable plans are rejected before checkout persistence", async () => {
  const { models, state } = createCheckoutModels({ plan: null });
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider(),
  });

  await assert.rejects(
    service.createOrder({ userId, planId: planId.toString(), idempotencyKey }),
    { statusCode: 404 }
  );
  assert.equal(state.membershipCreates.length, 0);
  assert.equal(state.paymentCreates.length, 0);
});

test("unpublished plans cannot be checked out", async () => {
  const { models, state } = createCheckoutModels({
    plan: createPlan({ isPublished: false }),
  });
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider(),
  });

  await assert.rejects(
    service.createOrder({ userId, planId: planId.toString(), idempotencyKey }),
    { statusCode: 404 }
  );
  assert.deepEqual(state.planQueries[0], {
    _id: planId.toString(),
    gym: gymId,
    isActive: true,
    isPublished: true,
  });
  assert.equal(state.membershipCreates.length, 0);
  assert.equal(state.paymentCreates.length, 0);
});

test("idempotent retries return the existing provider order without creating records", async () => {
  const existingPayment = {
    membership: membershipId,
    amount: 999,
    currency: "INR",
    status: "pending",
    razorpayOrderId: "order_existing",
    idempotencyKey,
  };
  const { models, state } = createCheckoutModels({
    paymentByIdempotencyKey: existingPayment,
  });
  const provider = createOrderProvider({
    createOrder: async () => assert.fail("Existing orders must be replayed."),
  });
  const service = createCheckoutService({
    ...models,
    orderProvider: provider,
  });

  const result = await service.createOrder({
    userId,
    planId: planId.toString(),
    idempotencyKey,
  });

  assert.deepEqual(result, {
    order: {
      id: "order_existing",
      amount: 99900,
      currency: "INR",
      keyId: "rzp_test_public_key",
    },
    replayed: true,
  });
  assert.equal(state.membershipCreates.length, 0);
  assert.equal(state.paymentCreates.length, 0);
});

test("a pending order for the same member and plan is reused", async () => {
  const pendingMembership = {
    _id: membershipId,
    startDate: new Date("2026-12-01T00:00:00.000Z"),
    endDate: new Date("2026-12-31T00:00:00.000Z"),
  };
  const { models, state } = createCheckoutModels({
    pendingMembership,
    pendingPayment: {
      membership: membershipId,
      amount: 999,
      currency: "INR",
      status: "pending",
      razorpayOrderId: "order_pending",
      idempotencyKey: "another-request-key-123456",
    },
  });
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider({
      createOrder: async () => assert.fail("A pending order must be reused."),
    }),
  });

  const result = await service.createOrder({
    userId,
    planId: planId.toString(),
    idempotencyKey,
  });

  assert.equal(result.replayed, true);
  assert.equal(result.order.id, "order_pending");
  assert.equal(state.membershipCreates.length, 0);
  assert.equal(state.paymentCreates.length, 0);
});

test("duplicate pending-membership inserts recover the winning membership", async () => {
  const recoveredMembership = {
    _id: new mongoose.Types.ObjectId(),
    startDate: new Date("2026-12-01T00:00:00.000Z"),
    endDate: new Date("2026-12-31T00:00:00.000Z"),
  };
  const { models, state } = createCheckoutModels({
    recoveredPendingMembership: recoveredMembership,
    membershipCreateError: Object.assign(
      new Error("duplicate pending membership"),
      { code: 11000 }
    ),
  });
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider(),
  });

  await service.createOrder({
    userId,
    planId: planId.toString(),
    idempotencyKey,
  });

  assert.equal(state.membershipCreateCalls, 1);
  assert.equal(state.paymentCreates[0].membership, recoveredMembership._id);
});

test("duplicate pending-payment inserts reuse the winner or return a retryable preparation state", async () => {
  const pendingMembership = {
    _id: membershipId,
    startDate: new Date("2026-12-01T00:00:00.000Z"),
    endDate: new Date("2026-12-31T00:00:00.000Z"),
  };
  const existingPayment = {
    membership: membershipId,
    amount: 999,
    currency: "INR",
    status: "pending",
    razorpayOrderId: "order_concurrent",
  };
  const { models, state } = createCheckoutModels({
    pendingMembership,
    recoveredPendingPayment: existingPayment,
    paymentCreateError: Object.assign(
      new Error("duplicate pending payment"),
      { code: 11000 }
    ),
  });
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider({
      createOrder: async () => assert.fail(
        "A concurrent provider order must be reused."
      ),
    }),
  });

  const result = await service.createOrder({
    userId,
    planId: planId.toString(),
    idempotencyKey,
  });

  assert.equal(result.order.id, "order_concurrent");
  assert.equal(result.replayed, true);
  assert.equal(state.paymentCreateCalls, 1);

  const preparingPayment = { ...existingPayment, razorpayOrderId: undefined };
  const preparingModels = createCheckoutModels({
    pendingMembership,
    pendingPayment: preparingPayment,
  });
  const preparingService = createCheckoutService({
    ...preparingModels.models,
    orderProvider: createOrderProvider(),
  });

  await assert.rejects(
    preparingService.createOrder({
      userId,
      planId: planId.toString(),
      idempotencyKey,
    }),
    { statusCode: 503 }
  );
});

test("provider failures never create successful payments or active memberships", async () => {
  const { models, state } = createCheckoutModels();
  const service = createCheckoutService({
    ...models,
    orderProvider: createOrderProvider({
      createOrder: async () => {
        const error = new Error("provider unavailable");
        error.statusCode = 503;
        throw error;
      },
    }),
  });

  await assert.rejects(
    service.createOrder({ userId, planId: planId.toString(), idempotencyKey }),
    { statusCode: 503 }
  );
  assert.equal(state.membershipCreates[0].status, "pending");
  assert.equal(state.paymentCreates[0].status, "pending");
  assert.equal(state.paymentUpdates[0].update.$set.status, "failed");
  assert.equal(
    state.paymentUpdates.some(({ update }) =>
      update.$set.status === "completed"
    ),
    false
  );
});

test("Razorpay provider requires credentials and validates its order response", async () => {
  let requestUrl;
  let requestOptions;
  const provider = createRazorpayOrderProvider({
    keyId: "rzp_test_public",
    keySecret: "test-secret",
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          id: "order_from_provider",
          amount: 99900,
          currency: "INR",
        }),
      };
    },
  });

  const result = await provider.createOrder({
    amount: 99900,
    currency: "INR",
    receipt: "safe-receipt",
  });

  assert.equal(requestUrl, "https://api.razorpay.com/v1/orders");
  assert.equal(requestOptions.method, "POST");
  assert.deepEqual(JSON.parse(requestOptions.body), {
    amount: 99900,
    currency: "INR",
    receipt: "safe-receipt",
  });
  assert.equal(requestOptions.headers.Authorization.startsWith("Basic "), true);
  assert.deepEqual(result, {
    id: "order_from_provider",
    amount: 99900,
    currency: "INR",
  });

  const unconfiguredProvider = createRazorpayOrderProvider({
    keyId: null,
    keySecret: null,
    fetchImpl: async () => assert.fail("Unconfigured provider must not run."),
  });
  await assert.rejects(
    unconfiguredProvider.createOrder({
      amount: 99900,
      currency: "INR",
      receipt: "safe-receipt",
    }),
    { statusCode: 503 }
  );
});

test("Razorpay provider timeouts cover both request and response-body reads", async () => {
  const waitForAbort = (signal) => new Promise((_resolve, reject) => {
    signal.addEventListener(
      "abort",
      () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
      { once: true }
    );
  });
  const stalledRequestProvider = createRazorpayOrderProvider({
    keyId: "rzp_test_public",
    keySecret: "test-secret",
    timeoutMs: 10,
    fetchImpl: (_url, { signal }) => waitForAbort(signal),
  });

  await assert.rejects(
    stalledRequestProvider.createOrder({
      amount: 99900,
      currency: "INR",
      receipt: "safe-receipt",
    }),
    { statusCode: 503 }
  );

  const stalledBodyProvider = createRazorpayOrderProvider({
    keyId: "rzp_test_public",
    keySecret: "test-secret",
    timeoutMs: 10,
    fetchImpl: async (_url, { signal }) => ({
      ok: true,
      json: () => waitForAbort(signal),
    }),
  });

  await assert.rejects(
    stalledBodyProvider.fetchPayment({ paymentId: "pay_valid456" }),
    { statusCode: 503 }
  );
});

test("overlapping membership blocks new provider orders", async () => {
  const { models, state } = createCheckoutModels({ activeMembership: { _id: membershipId } });
  const service = createCheckoutService({ ...models, orderProvider: createOrderProvider() });
  await assert.rejects(service.createOrder({ userId, planId, idempotencyKey }),
    { statusCode: 409, message: /already have/ });
  assert.equal(state.membershipCreates.length, 0);
  assert.equal(state.paymentCreates.length, 0);
});
