import Payment from "../models/Payment.js";
import Invoice from "../models/Invoice.js";
import Membership from "../models/Membership.js";
import RazorpayWebhookEvent from "../models/RazorpayWebhookEvent.js";

class PaymentIndexProvisioningError extends Error {}

const duplicateChecks = (collections) => [
  {
    collection: collections.payments,
    label: "Razorpay order IDs",
    match: { razorpayOrderId: { $exists: true } },
    group: { value: "$razorpayOrderId" },
  },
  {
    collection: collections.payments,
    label: "Razorpay payment IDs",
    match: { razorpayPaymentId: { $exists: true } },
    group: { value: "$razorpayPaymentId" },
  },
  {
    collection: collections.payments,
    label: "checkout idempotency keys",
    match: { idempotencyKey: { $type: "string" } },
    group: { user: "$user", key: "$idempotencyKey" },
  },
  {
    collection: collections.payments,
    label: "pending payments per membership",
    match: { status: "pending" },
    group: { membership: "$membership" },
  },
  {
    collection: collections.memberships,
    label: "pending memberships per user, gym, and plan",
    match: { status: "pending" },
    group: {
      user: "$user",
      gym: "$gym",
      membershipPlan: "$membershipPlan",
    },
  },
  {
    collection: collections.webhookEvents,
    label: "Razorpay webhook event IDs",
    match: { eventId: { $type: "string" } },
    group: { value: "$eventId" },
  },
  {
    collection: collections.invoices,
    label: "invoice payment references",
    match: { payment: { $exists: true } },
    group: { value: "$payment" },
  },
  {
    collection: collections.invoices,
    label: "invoice numbers",
    match: { invoiceNumber: { $type: "string" } },
    group: { value: "$invoiceNumber" },
  },
];

const indexDefinitions = ({
  payments,
  memberships,
  webhookEvents,
  invoices,
}) => [
  {
    collection: payments,
    keys: { razorpayOrderId: 1 },
    options: {
      unique: true,
      sparse: true,
      name: "razorpayOrderId_1",
    },
  },
  {
    collection: payments,
    keys: { razorpayPaymentId: 1 },
    options: {
      unique: true,
      sparse: true,
      name: "razorpayPaymentId_1",
    },
  },
  {
    collection: payments,
    keys: { user: 1, idempotencyKey: 1 },
    options: {
      unique: true,
      partialFilterExpression: {
        idempotencyKey: { $type: "string" },
      },
      name: "user_1_idempotencyKey_1",
    },
  },
  {
    collection: payments,
    keys: { membership: 1 },
    options: {
      unique: true,
      partialFilterExpression: { status: "pending" },
      name: "membership_1",
    },
  },
  {
    collection: memberships,
    keys: { user: 1, gym: 1, membershipPlan: 1 },
    options: {
      unique: true,
      partialFilterExpression: { status: "pending" },
      name: "user_1_gym_1_membershipPlan_1",
    },
  },
  {
    collection: webhookEvents,
    keys: { eventId: 1 },
    options: {
      unique: true,
      name: "eventId_1",
    },
  },
  {
    collection: invoices,
    keys: { payment: 1 },
    options: {
      unique: true,
      name: "payment_1",
    },
  },
  {
    collection: invoices,
    keys: { invoiceNumber: 1 },
    options: {
      unique: true,
      name: "invoiceNumber_1",
    },
  },
];

const assertUniqueDataIsClean = async (database, check) => {
  const duplicate = await check.collection.aggregate([
    { $match: check.match },
    { $group: { _id: check.group, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ]).toArray();

  if (duplicate.length > 0) {
    throw new PaymentIndexProvisioningError(
      `Duplicate ${check.label} exist. Resolve them before provisioning payment indexes.`
    );
  }
};

const hasPendingMembershipIndexOptions = (index) =>
  index.unique === true
  && index.partialFilterExpression?.status === "pending";

export const ensurePaymentIndexes = async (
  database,
  {
    PaymentModel = Payment,
    InvoiceModel = Invoice,
    MembershipModel = Membership,
    WebhookEventModel = RazorpayWebhookEvent,
  } = {}
) => {
  const topology = await database.admin().command({ hello: 1 });

  if (!topology.setName && topology.msg !== "isdbgrid") {
    throw new PaymentIndexProvisioningError(
      "MongoDB must be a replica set or sharded cluster to support payment transactions."
    );
  }

  const collections = {
    payments: database.collection(PaymentModel.collection.name),
    invoices: database.collection(InvoiceModel.collection.name),
    memberships: database.collection(MembershipModel.collection.name),
    webhookEvents: database.collection(WebhookEventModel.collection.name),
  };

  for (const check of duplicateChecks(collections)) {
    await assertUniqueDataIsClean(database, check);
  }

  for (const definition of indexDefinitions(collections)) {
    if (definition.collection !== collections.payments) {
      await definition.collection.createIndex(
        definition.keys,
        definition.options
      );
      continue;
    }

    if (definition.options.name !== "membership_1") {
      await definition.collection.createIndex(
        definition.keys,
        definition.options
      );
      continue;
    }

    const existingIndexes = await definition.collection.indexes();
    const priorMembershipIndex = existingIndexes.find(
      (index) => index.key?.membership === 1
        && Object.keys(index.key).length === 1
    );

    if (
      priorMembershipIndex
      && !hasPendingMembershipIndexOptions(priorMembershipIndex)
    ) {
      // Only the original plain lookup index is safe to replace and restore.
      if (
        priorMembershipIndex.name !== definition.options.name
        || priorMembershipIndex.unique
        || Object.keys(priorMembershipIndex).some(
          (key) => !["v", "ns", "key", "name", "unique", "background"].includes(key)
        )
      ) {
        throw new PaymentIndexProvisioningError(
          "Unexpected payment membership index. Review the existing definition before migration."
        );
      }
      await definition.collection.dropIndex(priorMembershipIndex.name);

      try {
        await definition.collection.createIndex(
          definition.keys,
          definition.options
        );
      } catch (error) {
        await definition.collection.createIndex(
          { membership: 1 },
          { name: priorMembershipIndex.name }
        );
        throw error;
      }

      continue;
    }

    await definition.collection.createIndex(
      definition.keys,
      definition.options
    );
  }
};

export { PaymentIndexProvisioningError };
