import assert from "node:assert/strict";
import test from "node:test";
import { authorizeRoles, protect } from "../middleware/auth.middleware.js";
import Invoice from "../models/Invoice.js";
import noStoreMiddleware from "../middleware/noStore.middleware.js";
import invoiceRoutes from "../routes/v1/invoice.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createInvoiceService } from "../services/invoice.service.js";
import { parseInvoiceNumber } from "../validators/invoice.validator.js";

const memberId = "member-01";
const ownerId = "owner-01";
const gymId = "gym-01";
const membershipId = "membership-01";
const planId = "plan-01";
const paymentId = "payment-01";
const now = new Date("2026-12-18T10:00:00.000Z");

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
  paymentOverrides = {},
  membershipOverrides = {},
  additionalPayments = [],
  additionalMemberships = [],
  address = {
    line1: "12 Fitness Road",
    city: "Pune",
    state: "Maharashtra",
    postalCode: "411001",
    country: "India",
  },
  invoiceNumberFactory,
} = {}) => {
  const payment = {
    _id: paymentId,
    user: memberId,
    membership: membershipId,
    amount: 1250,
    currency: "INR",
    status: "completed",
    razorpayPaymentId: "pay_verified123",
    createdAt: new Date("2026-12-18T09:00:00.000Z"),
    ...paymentOverrides,
  };
  const membership = {
    _id: membershipId,
    user: memberId,
    gym: gymId,
    membershipPlan: planId,
    startDate: new Date("2026-12-18T09:00:00.000Z"),
    endDate: new Date("2027-01-17T09:00:00.000Z"),
    status: "active",
    ...membershipOverrides,
  };
  const invoices = [];
  const paymentRecords = [payment, ...additionalPayments];
  const membershipRecords = [membership, ...additionalMemberships];
  let invoiceSequence = 0;
  const makeInvoiceNumber = invoiceNumberFactory ?? (() => {
    invoiceSequence += 1;
    return `FZ-2026-${String(invoiceSequence).padStart(12, "A")}`;
  });
  const matches = (document, filter) => Object.entries(filter).every(
    ([key, value]) =>
      document[key] !== undefined
      && String(document[key]) === String(value)
  );
  const InvoiceModel = {
    findOne(filter) {
      return createQuery(() =>
        invoices.find((candidate) => matches(candidate, filter)) ?? null
      );
    },
    async create(documents) {
      const document = documents[0];
      if (
        invoices.some((candidate) =>
          candidate.payment === document.payment
          || candidate.invoiceNumber === document.invoiceNumber
        )
      ) {
        throw Object.assign(new Error("duplicate invoice index"), {
          code: 11000,
        });
      }

      const created = {
        _id: `invoice-${invoices.length + 1}`,
        status: "paid",
        ...document,
      };
      invoices.push(created);
      return [created];
    },
  };
  const mongooseInstance = {
    async startSession() {
      return {
        async withTransaction(callback) {
          await callback();
        },
        async endSession() {},
      };
    },
  };
  const service = createInvoiceService({
    PaymentModel: {
      findOne(filter) {
        return createQuery(
          () => paymentRecords.find((candidate) =>
            candidate._id === filter._id
            && candidate.status === filter.status
          ) ?? null
        );
      },
    },
    MembershipModel: {
      findOne(filter) {
        return createQuery(
          () => membershipRecords.find((candidate) =>
            matches(candidate, filter)
          ) ?? null
        );
      },
    },
    UserModel: {
      findOne: () => createQuery(() => ({
        name: "Jordan Member",
        email: "jordan@example.test",
        phone: "555-0101",
      })),
    },
    GymModel: {
      findOne: () => createQuery(() => ({
        name: "FITZONE Central",
        contactInfo: {
          email: "billing@gym.example.test",
          phone: "555-0202",
        },
        address,
      })),
      exists: async (filter) =>
        filter._id === gymId && filter.owner === ownerId
          ? { _id: gymId }
          : null,
    },
    MembershipPlanModel: {
      findOne: () => createQuery(() => ({ name: "Monthly" })),
    },
    InvoiceModel,
    mongooseInstance,
    now: () => now,
    invoiceNumberFactory: makeInvoiceNumber,
  });

  return { service, payment, membership, invoices };
};

test("invoice schema enforces immutable billing fields and unique payment/number indexes", () => {
  const paths = Invoice.schema.paths;

  assert.equal(Invoice.schema.indexes().some(
    ([keys, options]) => keys.payment === 1 && options.unique
  ), true);
  assert.equal(Invoice.schema.indexes().some(
    ([keys, options]) => keys.invoiceNumber === 1 && options.unique
  ), true);
  assert.equal(paths.billingSnapshot.options.immutable, true);
  assert.equal(paths.paymentReference.options.immutable, true);
  assert.equal(paths.issuedAt.options.immutable, true);
});

test("member and owner invoice access is authenticated, no-store, and registered", () => {
  const route = invoiceRoutes.stack.find(
    (layer) => layer.route?.path === "/:invoiceNumber"
  );

  assert.ok(route);
  assert.deepEqual(Object.keys(route.route.methods), ["get"]);
  assert.equal(route.route.stack[0].handle, protect);
  assert.equal(route.route.stack.some(
    (layer) => layer.handle === noStoreMiddleware
  ), false);
  assert.equal(
    invoiceRoutes.stack.some((layer) => layer.handle === noStoreMiddleware),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === invoiceRoutes),
    true
  );

  const authorizeInvoiceAccess = authorizeRoles("user", "owner");
  for (const role of ["user", "owner"]) {
    let receivedError;
    authorizeInvoiceAccess({ user: { role } }, {}, (error) => {
      receivedError = error;
    });
    assert.equal(receivedError, undefined);
  }
  let deniedError;
  authorizeInvoiceAccess(
    { user: { role: "trainer" } },
    {},
    (error) => { deniedError = error; }
  );
  assert.equal(deniedError.statusCode, 403);
});

test("verified completed payment creates an immutable billing snapshot from server records", async () => {
  const { service, invoices, payment } = createHarness();
  const result = await service.ensureInvoiceForPayment({ paymentId });

  assert.equal(invoices.length, 1);
  assert.equal(result.invoiceNumber, "FZ-2026-AAAAAAAAAAA1");
  assert.equal(invoices[0].status, "paid");
  assert.equal(invoices[0].payment, payment._id);
  assert.equal(invoices[0].paymentReference, payment.razorpayPaymentId);
  assert.equal(invoices[0].amount, payment.amount);
  assert.equal(invoices[0].discount, 0);
  assert.equal(invoices[0].tax, 0);
  assert.equal(invoices[0].total, payment.amount);
  assert.equal(invoices[0].currency, payment.currency);
  assert.deepEqual(invoices[0].billingSnapshot.billedTo, {
    name: "Jordan Member",
    email: "jordan@example.test",
    phone: "555-0101",
  });
  assert.equal(invoices[0].billingSnapshot.billedBy.gymName, "FITZONE Central");
  assert.equal(invoices[0].billingSnapshot.taxTreatment, "not_configured");
  assert.equal(invoices[0].lines[0].amount, payment.amount);
});

test("invoice generation rejects pending and failed payments", async () => {
  for (const status of ["pending", "failed"]) {
    const { service, invoices } = createHarness({
      paymentOverrides: { status },
    });

    await assert.rejects(
      service.ensureInvoiceForPayment({ paymentId }),
      { statusCode: 409 }
    );
    assert.equal(invoices.length, 0);
  }
});

test("repeated and concurrent invoice generation returns one invoice per payment", async () => {
  const { service, invoices } = createHarness();
  const [first, concurrent] = await Promise.all([
    service.ensureInvoiceForPayment({ paymentId }),
    service.ensureInvoiceForPayment({ paymentId }),
  ]);
  const replay = await service.ensureInvoiceForPayment({ paymentId });

  assert.equal(invoices.length, 1);
  assert.equal(first.invoiceNumber, concurrent.invoiceNumber);
  assert.equal(first.invoiceNumber, replay.invoiceNumber);
});

test("distinct payments receive distinct invoice numbers", async () => {
  const generated = ["FZ-2026-AAAAAAAABBBB", "FZ-2026-CCCCCCCCDDDD"];
  let index = 0;
  const { service, invoices } = createHarness({
    additionalPayments: [{
      _id: "payment-02",
      user: memberId,
      membership: "membership-02",
      amount: 2500,
      currency: "INR",
      status: "completed",
      razorpayPaymentId: "pay_verified124",
      createdAt: now,
    }],
    additionalMemberships: [{
      _id: "membership-02",
      user: memberId,
      gym: gymId,
      membershipPlan: planId,
      startDate: now,
      endDate: new Date("2027-01-17T09:00:00.000Z"),
      status: "active",
    }],
    invoiceNumberFactory: () => generated[index++],
  });

  await service.ensureInvoiceForPayment({ paymentId });
  await service.ensureInvoiceForPayment({ paymentId: "payment-02" });

  assert.equal(invoices.length, 2);
  assert.equal(new Set(invoices.map((invoice) => invoice.invoiceNumber)).size, 2);
});

test("members can only retrieve their invoices and responses omit database IDs", async () => {
  const { service } = createHarness();
  await service.ensureInvoiceForPayment({ paymentId });

  const invoice = await service.getInvoiceForMember(
    memberId,
    "FZ-2026-AAAAAAAAAAA1"
  );
  assert.equal(invoice.invoiceNumber, "FZ-2026-AAAAAAAAAAA1");
  assert.equal(Object.hasOwn(invoice, "payment"), false);
  assert.equal(Object.hasOwn(invoice, "user"), false);

  await assert.rejects(
    service.getInvoiceForMember("another-member", invoice.invoiceNumber),
    { statusCode: 404 }
  );
});

test("owners can retrieve only invoices for their owned gyms", async () => {
  const { service } = createHarness();
  await service.ensureInvoiceForPayment({ paymentId });

  const invoice = await service.getInvoiceForOwner(
    ownerId,
    "FZ-2026-AAAAAAAAAAA1"
  );
  assert.equal(invoice.invoiceNumber, "FZ-2026-AAAAAAAAAAA1");

  await assert.rejects(
    service.getInvoiceForOwner("another-owner", invoice.invoiceNumber),
    { statusCode: 404 }
  );
});

test("invoice number validation rejects path fragments and malformed values", () => {
  assert.equal(parseInvoiceNumber("FZ-2026-AAAAAAAAAAA1"), "FZ-2026-AAAAAAAAAAA1");
  for (const value of ["../FZ-1", "FZ-2026-abc!", "A".repeat(33), ""]) {
    assert.throws(() => parseInvoiceNumber(value), { statusCode: 400 });
  }
  assert.equal(parseInvoiceNumber("fz-2026-abc"), "fz-2026-abc");
});

test("incomplete gym billing address prevents issuance", async () => {
  const { service, invoices } = createHarness({ address: null });
  await assert.rejects(
    service.ensureInvoiceForPayment({ paymentId }),
    { statusCode: 409 }
  );
  assert.equal(invoices.length, 0);
});
