import assert from "node:assert/strict";
import test from "node:test";
import contactRoutes from "../routes/v1/contact.routes.js";
import v1Routes from "../routes/v1/index.js";
import noStoreMiddleware from "../middleware/noStore.middleware.js";
import { requireCsrfTokenAlways } from "../middleware/csrf.middleware.js";
import { parseContactSubmission } from "../validators/contact.validator.js";
import { createContactService } from "../services/contact.service.js";

const validSubmission = {
  name: "Aarav Patel",
  email: "aarav@example.test",
  phone: "+91 98765 43210",
  subject: "Private floor tour",
  message: "I would like to visit the gym this week.",
};

test("contact submission validates, normalizes, and hashes idempotency keys", () => {
  const parsed = parseContactSubmission(
    validSubmission,
    "contact_attempt_123456"
  );

  assert.equal(parsed.name, "Aarav Patel");
  assert.equal(parsed.email, "aarav@example.test");
  assert.equal(parsed.phone, "+91 98765 43210");
  assert.equal(parsed.subject, "Private floor tour");
  assert.equal(parsed.message, "I would like to visit the gym this week.");
  assert.match(parsed.idempotencyKeyHash, /^[a-f0-9]{64}$/);
});

test("contact messages preserve safe multiline text", () => {
  const parsed = parseContactSubmission(
    {
      ...validSubmission,
      message: "  I would like to visit.\r\n  Please send available times.  ",
    },
    "contact_attempt_123456"
  );
  assert.equal(parsed.message, "I would like to visit.\nPlease send available times.");
});

test("contact submission rejects oversized, malicious HTML, and header injection input", () => {
  for (const submission of [
    { ...validSubmission, name: "<b>Aarav</b>" },
    { ...validSubmission, subject: "Tour\r\nBcc: attacker@example.test" },
    { ...validSubmission, message: "<script>alert(1)</script>" },
    { ...validSubmission, message: "x".repeat(1001) },
  ]) {
    assert.throws(
      () => parseContactSubmission(submission, "contact_attempt_123456"),
      { statusCode: 400 }
    );
  }

  assert.throws(
    () => parseContactSubmission(validSubmission, ""),
    { statusCode: 400 }
  );
});

test("contact submission provider success and duplicate behavior", async () => {
  const submissions = new Map();
  let sentCalls = 0;
  const ContactSubmissionModel = {
    findOne(filter) {
      const match = submissions.get(filter.idempotencyKeyHash) ?? null;
      return {
        select() {
          return this;
        },
        lean: async () => match
          ? { _id: "submission-1", status: match.status }
          : null,
      };
    },
    async create(document) {
      submissions.set(document.idempotencyKeyHash, {
        _id: "submission-1",
        status: "pending",
      });
      return { _id: "submission-1", ...document };
    },
    async findOneAndUpdate() {
      return null;
    },
    async updateOne(filter, update) {
      const record = submissions.get(filter.idempotencyKeyHash);
      if (record) {
        record.status = update.$set.status;
      }
      return { modifiedCount: 1 };
    },
  };
  const service = createContactService({
    ContactSubmissionModel,
    recipientEmail: "owner@example.test",
    sendMessage: async () => {
      sentCalls += 1;
      return { status: "sent", delivered: true };
    },
  });
  const submission = parseContactSubmission(
    validSubmission,
    "contact_attempt_123456"
  );

  assert.deepEqual(await service.submit(submission), { duplicate: false });
  assert.deepEqual(await service.submit(submission), { duplicate: true });
  assert.equal(sentCalls, 1);
});

test("contact submission never reports success on provider failure", async () => {
  const ContactSubmissionModel = {
    findOne() {
      return {
        select() {
          return this;
        },
        lean: async () => null,
      };
    },
    async create() {
      return { _id: "submission-1" };
    },
    async updateOne() {
      return { modifiedCount: 1 };
    },
  };

  for (const delivery of [
    { status: "failed", delivered: false },
    { status: "unavailable", delivered: false },
    null,
  ]) {
    const service = createContactService({
      ContactSubmissionModel,
      recipientEmail: "owner@example.test",
      sendMessage: async () => delivery,
    });
    await assert.rejects(
      service.submit(parseContactSubmission(
        validSubmission,
        "contact_attempt_123456"
      )),
      { statusCode: 503 }
    );
  }
});

test("failed contact delivery can be retried only after atomic acquisition", async () => {
  const record = {
    _id: "submission-1",
    status: "failed",
    idempotencyKeyHash: "key-hash",
  };
  const ContactSubmissionModel = {
    findOne() {
      return {
        select() {
          return this;
        },
        lean: async () => ({ _id: record._id, status: record.status }),
      };
    },
    findOneAndUpdate(filter, update) {
      if (record._id !== filter._id || record.status !== filter.status) {
        return {
          select() {
            return this;
          },
          lean: async () => null,
        };
      }
      record.status = update.$set.status;
      return {
        select() {
          return this;
        },
        lean: async () => ({ _id: record._id }),
      };
    },
    async updateOne(filter, update) {
      if (record.status === filter.status) {
        record.status = update.$set.status;
        return { modifiedCount: 1 };
      }
      return { modifiedCount: 0 };
    },
  };
  let sendCalls = 0;
  const service = createContactService({
    ContactSubmissionModel,
    recipientEmail: "owner@example.test",
    sendMessage: async () => {
      sendCalls += 1;
      return { status: "sent", delivered: true };
    },
  });
  const submission = {
    ...validSubmission,
    idempotencyKeyHash: "key-hash",
  };

  assert.deepEqual(await service.submit(submission), { duplicate: false });
  assert.equal(record.status, "sent");
  assert.equal(sendCalls, 1);
});

test("a failed contact-submission claim never starts provider delivery", async () => {
  let sendCalls = 0;
  const ContactSubmissionModel = {
    findOne() {
      return {
        select() {
          return this;
        },
        lean: async () => ({ _id: "submission-1", status: "failed" }),
      };
    },
    findOneAndUpdate() {
      return {
        select() {
          return this;
        },
        lean: async () => null,
      };
    },
  };
  const service = createContactService({
    ContactSubmissionModel,
    recipientEmail: "owner@example.test",
    sendMessage: async () => {
      sendCalls += 1;
      return { status: "sent", delivered: true };
    },
  });

  await assert.rejects(
    service.submit({
      ...validSubmission,
      idempotencyKeyHash: "key-hash",
    }),
    { statusCode: 409 }
  );
  assert.equal(sendCalls, 0);
});

test("contact submission requires server recipient configuration", async () => {
  const service = createContactService({
    ContactSubmissionModel: {},
    recipientEmail: null,
  });

  await assert.rejects(
    service.submit(parseContactSubmission(
      validSubmission,
      "contact_attempt_123456"
    )),
    { statusCode: 503 }
  );
});

test("contact route is public, no-store, CSRF protected, and registered", () => {
  const route = contactRoutes.stack.find(
    (layer) => layer.route?.path === "/"
  );

  assert.ok(route);
  assert.deepEqual(Object.keys(route.route.methods), ["post"]);
  assert.equal(
    route.route.stack.some((layer) =>
      layer.handle === requireCsrfTokenAlways
    ),
    true
  );
  assert.equal(
    contactRoutes.stack.some((layer) =>
      layer.handle === noStoreMiddleware
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === contactRoutes),
    true
  );
});
