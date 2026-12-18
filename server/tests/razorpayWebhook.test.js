import assert from "node:assert/strict";
import crypto from "crypto";
import test from "node:test";
import captureRazorpayWebhookRawBody from
  "../middleware/captureRazorpayWebhookRawBody.middleware.js";
import noStoreMiddleware from "../middleware/noStore.middleware.js";
import RazorpayWebhookEvent from "../models/RazorpayWebhookEvent.js";
import v1Routes from "../routes/v1/index.js";
import razorpayWebhookRoutes from "../routes/v1/razorpayWebhook.routes.js";
import {
  createRazorpayWebhookService,
} from "../services/razorpayWebhook.service.js";

const webhookSecret = "webhook-test-secret";
const eventId = "evt_event123";
const orderId = "order_valid123";
const paymentId = "pay_valid456";

const createEventBody = ({
  event = "payment.captured",
  order = orderId,
  payment = paymentId,
  amount = 99900,
  currency = "INR",
  status = event === "payment.failed" ? "failed" : "captured",
  captured = event !== "payment.failed",
} = {}) => Buffer.from(JSON.stringify({
  event,
  payload: {
    payment: {
      entity: {
        id: payment,
        order_id: order,
        amount,
        currency,
        status,
        captured,
      },
    },
  },
}));

const signatureFor = (rawBody) =>
  crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

const createHarness = ({
  reconcile,
  eventModelOverrides = {},
  webhookSecret: configuredSecret = webhookSecret,
} = {}) => {
  const events = new Map();
  const reconciliationCalls = [];
  const WebhookEventModel = {
    findOne({ eventId: requestedEventId }) {
      return {
        select() {
          return this;
        },
        lean: async () => events.get(requestedEventId) ?? null,
      };
    },
    async create(eventRecord) {
      if (events.has(eventRecord.eventId)) {
        throw Object.assign(new Error("duplicate event"), { code: 11000 });
      }

      events.set(eventRecord.eventId, { ...eventRecord });
      return eventRecord;
    },
    ...eventModelOverrides,
  };
  const paymentReconciliation = {
    async reconcileWebhookPayment(args) {
      reconciliationCalls.push(args);

      if (reconcile) {
        return reconcile(args);
      }

      return { outcome: "payment_completed" };
    },
  };
  const service = createRazorpayWebhookService({
    WebhookEventModel,
    paymentReconciliation,
    webhookSecret: configuredSecret,
  });

  return { service, events, reconciliationCalls };
};

const webhookRequest = (overrides = {}) => {
  const rawBody = createEventBody(overrides);

  return {
    rawBody,
    signature: signatureFor(rawBody),
    eventId,
  };
};

test("webhook route is registered under v1, no-store, and accepts POST only", () => {
  const routeLayer = razorpayWebhookRoutes.stack.find(
    (layer) => layer.route?.path === "/"
  );

  assert.ok(routeLayer);
  assert.deepEqual(Object.keys(routeLayer.route.methods), ["post"]);
  assert.equal(
    razorpayWebhookRoutes.stack.some(
      (layer) => layer.handle === noStoreMiddleware
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === razorpayWebhookRoutes),
    true
  );
  assert.equal(
    RazorpayWebhookEvent.schema.indexes().some(
      ([keys, options]) => keys.eventId === 1 && options.unique === true
    ),
    true
  );
});

test("JSON parser raw-body hook preserves exact webhook bytes only on its route", () => {
  const rawBody = Buffer.from('{"event":"payment.captured"} \n');
  const request = { path: "/api/v1/webhooks/razorpay" };

  captureRazorpayWebhookRawBody(request, {}, rawBody);

  assert.notEqual(request.rawBody, rawBody);
  assert.deepEqual(request.rawBody, rawBody);

  const unrelatedRequest = { path: "/api/v1/checkout/verify" };
  captureRazorpayWebhookRawBody(unrelatedRequest, {}, rawBody);
  assert.equal(unrelatedRequest.rawBody, undefined);
});

test("valid signed captured event is reconciled and durably recorded", async () => {
  const { service, events, reconciliationCalls } = createHarness();

  const result = await service.processWebhook(webhookRequest());

  assert.deepEqual(result, {
    replayed: false,
    outcome: "payment_completed",
  });
  assert.equal(reconciliationCalls.length, 1);
  assert.deepEqual(reconciliationCalls[0], {
    event: "payment.captured",
    eventPayment: {
      paymentId,
      orderId,
      amount: 99900,
      currency: "INR",
    },
  });
  assert.deepEqual(events.get(eventId), {
    eventId,
    event: "payment.captured",
    orderId,
    paymentId,
    outcome: "payment_completed",
  });
});

test("invalid signature and modified raw bytes are rejected before reconciliation", async () => {
  const { service, reconciliationCalls, events } = createHarness();
  const request = webhookRequest();

  await assert.rejects(
    service.processWebhook({ ...request, signature: "a".repeat(64) }),
    { statusCode: 400 }
  );

  await assert.rejects(
    service.processWebhook({
      ...request,
      rawBody: Buffer.concat([request.rawBody, Buffer.from(" ")]),
    }),
    { statusCode: 400 }
  );

  assert.equal(reconciliationCalls.length, 0);
  assert.equal(events.size, 0);
});

test("missing webhook secret fails closed without processing the event", async () => {
  const { service, reconciliationCalls, events } = createHarness({
    webhookSecret: null,
  });

  await assert.rejects(
    service.processWebhook(webhookRequest()),
    { statusCode: 503 }
  );
  assert.equal(reconciliationCalls.length, 0);
  assert.equal(events.size, 0);
});

test("unknown orders remain retryable and are recorded after they become available", async () => {
  let outcome = "unknown_order";
  const { service, events } = createHarness({
    reconcile: async () => ({ outcome }),
  });

  const request = webhookRequest();

  await assert.rejects(
    service.processWebhook(request),
    { statusCode: 503 }
  );
  assert.equal(events.size, 0);

  outcome = "payment_completed";
  assert.equal(
    (await service.processWebhook(request)).outcome,
    "payment_completed"
  );
  assert.equal(events.get(eventId).outcome, "payment_completed");
});

test("duplicate completed event deliveries rerun idempotent invoice reconciliation", async () => {
  let invoiceCreations = 0;
  const { service, events, reconciliationCalls } = createHarness({
    reconcile: async () => {
      if (invoiceCreations === 0) {
        invoiceCreations += 1;
      }

      return { outcome: "payment_completed" };
    },
  });
  const request = webhookRequest();

  await service.processWebhook(request);
  const duplicate = await service.processWebhook(request);

  assert.equal(duplicate.replayed, true);
  assert.equal(duplicate.outcome, "payment_completed");
  assert.equal(reconciliationCalls.length, 2);
  assert.equal(invoiceCreations, 1);
  assert.equal(events.size, 1);
});

test("duplicate event-ID index violations read the committed event before acknowledging", async () => {
  const rawBody = createEventBody();
  const committedEvent = {
    eventId,
    event: "payment.captured",
    orderId,
    paymentId,
    outcome: "payment_completed",
  };
  let lookupCount = 0;
  const reconciliationCalls = [];
  const service = createRazorpayWebhookService({
    webhookSecret,
    paymentReconciliation: {
      async reconcileWebhookPayment() {
        reconciliationCalls.push(true);
        return { outcome: "payment_completed" };
      },
    },
    WebhookEventModel: {
      findOne() {
        return {
          select() {
            return this;
          },
          async lean() {
            lookupCount += 1;
            return lookupCount === 1 ? null : committedEvent;
          },
        };
      },
      async create() {
        throw Object.assign(new Error("duplicate event ID"), {
          code: 11000,
        });
      },
    },
  });

  const result = await service.processWebhook({
    rawBody,
    signature: signatureFor(rawBody),
    eventId,
  });

  assert.deepEqual(result, {
    replayed: true,
    outcome: "payment_completed",
  });
  assert.equal(lookupCount, 2);
  assert.equal(reconciliationCalls.length, 1);
});

test("failed reconciliation and durable-store failure return retryable errors", async () => {
  let shouldFail = true;
  const { service, events } = createHarness({
    reconcile: async () => {
      if (shouldFail) {
        throw Object.assign(new Error("transaction unavailable"), {
          statusCode: 503,
        });
      }

      return { outcome: "payment_completed" };
    },
  });
  const request = webhookRequest();

  await assert.rejects(
    service.processWebhook(request),
    { statusCode: 503 }
  );
  assert.equal(events.size, 0);

  shouldFail = false;
  assert.equal(
    (await service.processWebhook(request)).outcome,
    "payment_completed"
  );

  const failingStore = createHarness({
    eventModelOverrides: {
      async create() {
        throw new Error("database unavailable");
      },
    },
  });

  await assert.rejects(
    failingStore.service.processWebhook(webhookRequest({
      payment: "pay_other456",
    })),
    { statusCode: 503 }
  );
});

test("event-store failure can be retried after finalization without duplicating activation", async () => {
  const rawBody = createEventBody();
  const events = new Map();
  let shouldFailPersistence = true;
  let reconciliations = 0;
  const service = createRazorpayWebhookService({
    webhookSecret,
    paymentReconciliation: {
      async reconcileWebhookPayment() {
        reconciliations += 1;
        return {
          outcome: reconciliations === 1
            ? "payment_completed"
            : "payment_already_completed",
        };
      },
    },
    WebhookEventModel: {
      findOne({ eventId: requestedId }) {
        return {
          select() {
            return this;
          },
          lean: async () => events.get(requestedId) ?? null,
        };
      },
      async create(record) {
        if (shouldFailPersistence) {
          throw new Error("temporary event store failure");
        }

        events.set(record.eventId, record);
      },
    },
  });
  const request = {
    rawBody,
    signature: signatureFor(rawBody),
    eventId,
  };

  await assert.rejects(
    service.processWebhook(request),
    { statusCode: 503 }
  );
  assert.equal(events.size, 0);

  shouldFailPersistence = false;
  const retryResult = await service.processWebhook(request);

  assert.equal(retryResult.outcome, "payment_already_completed");
  assert.equal(reconciliations, 2);
  assert.equal(events.get(eventId).outcome, "payment_already_completed");
});

test("failed, captured, and irrelevant events are classified explicitly", async () => {
  const { service, events, reconciliationCalls } = createHarness({
    reconcile: async ({ event }) => ({
      outcome: event === "payment.failed"
        ? "payment_failed"
        : "payment_completed",
    }),
  });

  const failedResult = await service.processWebhook({
    ...webhookRequest({ event: "payment.failed" }),
    eventId: "evt_failed123",
  });
  const ignoredResult = await service.processWebhook({
    rawBody: Buffer.from(JSON.stringify({ event: "order.paid" })),
    signature: signatureFor(Buffer.from(JSON.stringify({ event: "order.paid" }))),
    eventId: "evt_orderpaid123",
  });

  assert.equal(failedResult.outcome, "payment_failed");
  assert.equal(events.get("evt_failed123").outcome, "payment_failed");
  assert.equal(ignoredResult.outcome, "ignored");
  assert.equal(events.get("evt_orderpaid123").outcome, "ignored");
  assert.equal(reconciliationCalls.length, 1);
});
