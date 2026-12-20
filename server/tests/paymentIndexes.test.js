import assert from "node:assert/strict";
import test from "node:test";
import Invoice from "../models/Invoice.js";
import Membership from "../models/Membership.js";
import Payment from "../models/Payment.js";
import RazorpayWebhookEvent from "../models/RazorpayWebhookEvent.js";
import {
  ensurePaymentIndexes,
  PaymentIndexProvisioningError,
} from "../services/paymentIndexProvisioning.service.js";

const hasIndex = (schema, keys, matchesOptions) =>
  schema.indexes().some(([indexKeys, options]) =>
    JSON.stringify(indexKeys) === JSON.stringify(keys)
    && matchesOptions(options)
  );

const makeCollection = ({ indexes = [], duplicate = false } = {}) => {
  const createdIndexes = [];
  const droppedIndexes = [];
  const aggregateCalls = [];

  return {
    createdIndexes,
    droppedIndexes,
    aggregateCalls,
    async indexes() {
      return indexes;
    },
    async dropIndex(name) {
      droppedIndexes.push(name);
    },
    async createIndex(keys, options) {
      createdIndexes.push({ keys, options });
      return options.name;
    },
    aggregate(pipeline) {
      aggregateCalls.push(pipeline);
      return {
        toArray: async () => duplicate ? [{ _id: "duplicate", count: 2 }] : [],
      };
    },
  };
};

const createDatabase = ({
  topology = { setName: "rs0" },
  duplicateCollection,
} = {}) => {
  const collections = new Map([
    [
      Payment.collection.name,
      makeCollection({
        indexes: [
          { key: { membership: 1 }, name: "membership_1", unique: false },
        ],
        duplicate: duplicateCollection === Payment.collection.name,
      }),
    ],
    [
      Membership.collection.name,
      makeCollection({
        duplicate: duplicateCollection === Membership.collection.name,
      }),
    ],
    [
      Invoice.collection.name,
      makeCollection({
        duplicate: duplicateCollection === Invoice.collection.name,
      }),
    ],
    [
      RazorpayWebhookEvent.collection.name,
      makeCollection({
        duplicate:
          duplicateCollection === RazorpayWebhookEvent.collection.name,
      }),
    ],
  ]);
  const adminCalls = [];
  const database = {
    admin() {
      return {
        async command(command) {
          adminCalls.push(command);
          return topology;
        },
      };
    },
    collection(name) {
      return collections.get(name);
    },
  };

  return { database, collections, adminCalls };
};

test("payment, membership, and webhook schemas declare required unique indexes", () => {
  assert.equal(
    hasIndex(
      Payment.schema,
      { razorpayOrderId: 1 },
      (options) => options.unique && options.sparse
    ),
    true
  );
  assert.equal(
    hasIndex(
      Payment.schema,
      { razorpayPaymentId: 1 },
      (options) => options.unique && options.sparse
    ),
    true
  );
  assert.equal(
    hasIndex(
      Payment.schema,
      { user: 1, idempotencyKey: 1 },
      (options) =>
        options.unique
        && options.partialFilterExpression.idempotencyKey.$type === "string"
    ),
    true
  );
  assert.equal(
    hasIndex(
      Payment.schema,
      { membership: 1 },
      (options) =>
        options.unique
        && options.partialFilterExpression.status === "pending"
    ),
    true
  );
  assert.equal(
    hasIndex(
      Membership.schema,
      { user: 1, gym: 1, membershipPlan: 1 },
      (options) =>
        options.unique
        && options.partialFilterExpression.status === "pending"
    ),
    true
  );
  assert.equal(
    hasIndex(
      RazorpayWebhookEvent.schema,
      { eventId: 1 },
      (options) => options.unique
    ),
    true
  );
  assert.equal(
    hasIndex(
      Invoice.schema,
      { payment: 1 },
      (options) => options.unique
    ),
    true
  );
  assert.equal(
    hasIndex(
      Invoice.schema,
      { invoiceNumber: 1 },
      (options) => options.unique
    ),
    true
  );
});

test("index provisioning verifies topology, preflights duplicates, and replaces the legacy index", async () => {
  const { database, collections, adminCalls } = createDatabase();

  await ensurePaymentIndexes(database);

  const paymentCollection = collections.get(Payment.collection.name);
  assert.deepEqual(adminCalls, [{ hello: 1 }]);
  assert.deepEqual(paymentCollection.droppedIndexes, ["membership_1"]);
  assert.equal(paymentCollection.createdIndexes.length, 4);
  assert.equal(
    paymentCollection.createdIndexes.some(
      ({ keys, options }) =>
        keys.membership === 1
        && options.unique
        && options.partialFilterExpression.status === "pending"
    ),
    true
  );
  assert.equal(
    collections.get(Membership.collection.name).createdIndexes.length,
    1
  );
  assert.equal(
    collections.get(RazorpayWebhookEvent.collection.name).createdIndexes.length,
    1
  );
  assert.equal(
    collections.get(Invoice.collection.name).createdIndexes.length,
    2
  );
});

test("index provisioning rejects standalone MongoDB before changing indexes", async () => {
  const { database, collections } = createDatabase({ topology: {} });

  await assert.rejects(
    ensurePaymentIndexes(database),
    (error) =>
      error instanceof PaymentIndexProvisioningError
      && /replica set or sharded cluster/i.test(error.message)
  );

  for (const collection of collections.values()) {
    assert.equal(collection.createdIndexes.length, 0);
    assert.equal(collection.droppedIndexes.length, 0);
  }
});

test("index provisioning stops safely when existing duplicate data is found", async () => {
  const { database, collections } = createDatabase({
    duplicateCollection: Membership.collection.name,
  });

  await assert.rejects(
    ensurePaymentIndexes(database),
    (error) =>
      error instanceof PaymentIndexProvisioningError
      && /duplicate pending memberships/i.test(error.message)
  );

  for (const collection of collections.values()) {
    assert.equal(collection.createdIndexes.length, 0);
    assert.equal(collection.droppedIndexes.length, 0);
  }
});

test("index migration preserves custom and stronger payment constraints", async () => {
  for (const options of [
    { name: "custom" }, { unique: true }, { sparse: true },
    { partialFilterExpression: { status: "completed" } },
  ]) {
    const { database, collections } = createDatabase();
    const payments = collections.get(Payment.collection.name);
    payments.indexes = async () => [{ key: { membership: 1 }, name: "membership_1", ...options }];
    await assert.rejects(ensurePaymentIndexes(database), /Unexpected payment membership index/);
    assert.deepEqual(payments.droppedIndexes, []);
  }
});
