import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import {
  buildMembershipListPipeline,
  createMembershipService,
} from "../services/membership.service.js";
import {
  parseMembershipId,
  parseMembershipListQuery,
} from "../validators/membership.validator.js";
import membershipRoutes from "../routes/v1/membership.routes.js";
import {
  membershipUpdateUnavailable,
} from "../controllers/membership.controller.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const foreignGymId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const planId = new mongoose.Types.ObjectId();
const membershipId = new mongoose.Types.ObjectId();
const userCollection = "users";
const membershipPlanCollection = "membershipplans";
const paymentCollection = "payments";

const createQuery = (value) => ({
  select() {
    return this;
  },
  sort() {
    return this;
  },
  limit() {
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

const createBaseModels = (overrides = {}) => ({
  GymModel: {
    find: () => createQuery([{ _id: ownedGymId }]),
  },
  InvoiceModel: {
    find: () => createQuery([]),
  },
  MembershipModel: {
    aggregate: async () => [],
    findOne: () => createQuery(null),
  },
  MembershipPlanModel: {
    collection: { name: membershipPlanCollection },
    findOne: () => createQuery(null),
  },
  PaymentModel: {
    collection: { name: paymentCollection },
    find: () => createQuery([]),
  },
  UserModel: {
    collection: { name: userCollection },
    findOne: () => createQuery(null),
  },
  ...overrides,
});

test("owner authorization permits owners and denies users", () => {
  const runAuthorization = (role) => {
    let receivedError;
    authorizeRoles("owner")(
      role === null ? {} : { user: { role } },
      {},
      (error) => {
        receivedError = error;
      }
    );

    return receivedError;
  };

  assert.equal(runAuthorization("owner"), undefined);
  assert.equal(runAuthorization("user").statusCode, 403);
  assert.equal(runAuthorization(undefined).statusCode, 403);
  assert.equal(runAuthorization(null).statusCode, 401);
});

test("membership list query validates bounded pagination and supported filters", () => {
  assert.deepEqual(
    parseMembershipListQuery({
      page: "3",
      limit: "25",
      search: "  Ana  ",
      membershipStatus: "ACTIVE",
      membershipPlanId: planId.toString(),
    }),
    {
      page: 3,
      limit: 25,
      search: "Ana",
      membershipStatus: "active",
      membershipPlanId: planId.toString(),
    }
  );
  assert.deepEqual(
    parseMembershipListQuery({ membershipStatus: "all" }).membershipStatus,
    undefined
  );

  assert.throws(() => parseMembershipListQuery({ page: "0" }), {
    statusCode: 400,
  });
  assert.throws(() => parseMembershipListQuery({ limit: "101" }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseMembershipListQuery({ search: "x".repeat(101) }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipListQuery({ membershipStatus: "paused" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipListQuery({ membershipPlanId: "not-an-id" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipListQuery({ gymId: foreignGymId.toString() }),
    { statusCode: 400 }
  );
});

test("membership IDs reject malformed MongoDB IDs", () => {
  assert.equal(parseMembershipId(membershipId.toString()), membershipId.toString());
  assert.throws(() => parseMembershipId("not-an-id"), { statusCode: 400 });
});

test("membership aggregation scopes results and applies filters, search and pagination", async () => {
  const filters = parseMembershipListQuery({
    page: "2",
    limit: "10",
    search: "Ana.*",
    membershipStatus: "active",
    membershipPlanId: planId.toString(),
  });
  const pipeline = buildMembershipListPipeline({
    gymIds: [ownedGymId],
    filters,
    skip: 10,
    limit: 10,
    userCollection,
    membershipPlanCollection,
    paymentCollection,
  });

  assert.deepEqual(pipeline[0].$match, {
    gym: { $in: [ownedGymId] },
    status: "active",
    membershipPlan: new mongoose.Types.ObjectId(planId),
  });

  const userLookup = pipeline.find((stage) => stage.$lookup?.from === "users")
    .$lookup;
  const userMatch = userLookup.pipeline[0].$match;
  assert.equal(userMatch.role, "user");
  assert.deepEqual(userMatch.$or[0].name, {
    $regex: "Ana\\.\\*",
    $options: "i",
  });
  assert.deepEqual(userLookup.pipeline[1].$project, {
    _id: 1,
    name: 1,
    email: 1,
    phone: 1,
    profileImage: 1,
  });

  const planLookup = pipeline.find(
    (stage) => stage.$lookup?.from === membershipPlanCollection
  ).$lookup;
  assert.deepEqual(
    planLookup.pipeline[0].$match.$expr.$and,
    [
      { $eq: ["$_id", "$$planId"] },
      { $eq: ["$gym", "$$gymId"] },
    ]
  );

  const paymentLookup = pipeline.find(
    (stage) => stage.$lookup?.from === paymentCollection
  ).$lookup;
  assert.deepEqual(paymentLookup.pipeline.at(-1).$project, {
    _id: 0,
    amount: 1,
    currency: 1,
    status: 1,
    createdAt: 1,
  });

  const facet = pipeline.at(-1).$facet;
  assert.equal(facet.memberships.find((stage) => stage.$skip !== undefined).$skip, 10);
  assert.equal(facet.memberships.find((stage) => stage.$limit !== undefined).$limit, 10);
});

test("list uses the authenticated owner's gyms and returns server pagination", async () => {
  let ownerFilter;
  let aggregationPipeline;
  const models = createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId }]);
      },
    },
    MembershipModel: {
      async aggregate(pipeline) {
        aggregationPipeline = pipeline;
        return [{
          metadata: [{ total: 21 }],
          memberships: [{ membership: { id: membershipId.toString() } }],
        }];
      },
    },
  });
  const service = createMembershipService(models);
  const result = await service.listMemberships(
    ownerId,
    parseMembershipListQuery({ page: "2", limit: "10" })
  );

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.deepEqual(aggregationPipeline[0].$match.gym.$in, [ownedGymId]);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    total: 21,
    totalPages: 3,
  });
  assert.equal(result.memberships.length, 1);
});

test("membership details deny cross-gym access before reading member or payment data", async () => {
  let membershipFilter;
  const models = createBaseModels({
    GymModel: {
      find: () => createQuery([{ _id: ownedGymId }]),
    },
    MembershipModel: {
      findOne(filter) {
        membershipFilter = filter;
        return createQuery(null);
      },
    },
    UserModel: {
      collection: { name: userCollection },
      findOne() {
        assert.fail("Member data must not be read for an out-of-scope membership.");
      },
    },
  });
  const service = createMembershipService(models);

  await assert.rejects(
    service.getMembershipDetails(ownerId, membershipId.toString()),
    { statusCode: 404 }
  );
  assert.deepEqual(membershipFilter, {
    _id: membershipId.toString(),
    gym: { $in: [ownedGymId] },
  });
});

test("membership details return safe summaries and preserve payment and membership status separately", async () => {
  const secretMarker = "do-not-return-this-secret";
  const filters = {};
  const projections = {};
  const membership = {
    _id: membershipId,
    user: memberId,
    membershipPlan: planId,
    gym: ownedGymId,
    status: "pending",
    startDate: new Date("2026-01-01T00:00:00.000Z"),
    endDate: new Date("2026-02-01T00:00:00.000Z"),
    createdAt: new Date("2025-12-31T00:00:00.000Z"),
    updatedAt: new Date("2025-12-31T00:00:00.000Z"),
  };
  const models = createBaseModels({
    MembershipModel: {
      findOne(filter) {
        filters.membership = filter;
        return {
          select(projection) {
            projections.membership = projection;
            return this;
          },
          lean: () => Promise.resolve(membership),
        };
      },
    },
    UserModel: {
      collection: { name: userCollection },
      findOne(filter) {
        filters.member = filter;
        return {
          select(projection) {
            projections.member = projection;
            return this;
          },
          lean: () => Promise.resolve({
            _id: memberId,
            name: "Member",
            email: "member@example.test",
            phone: "555-0100",
            profileImage: null,
            password: secretMarker,
            passwordResetTokenHash: secretMarker,
            emailVerificationTokenHash: secretMarker,
            tokenVersion: 99,
          }),
        };
      },
    },
    MembershipPlanModel: {
      collection: { name: membershipPlanCollection },
      findOne(filter) {
        filters.plan = filter;
        return {
          select(projection) {
            projections.plan = projection;
            return this;
          },
          lean: () => Promise.resolve({
            _id: planId,
            name: "Monthly",
            duration: 30,
            price: 99,
            isActive: true,
            gym: ownedGymId,
          }),
        };
      },
    },
    PaymentModel: {
      collection: { name: paymentCollection },
      find(filter) {
        filters.payments = filter;
        return {
          select(projection) {
            projections.payments = projection;
            return this;
          },
          sort() {
            return this;
          },
          limit() {
            return this;
          },
          lean: () => Promise.resolve([{
            amount: 99,
            currency: "INR",
            status: "completed",
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
            razorpayOrderId: secretMarker,
            razorpayPaymentId: secretMarker,
          }]),
        };
      },
    },
    InvoiceModel: {
      find(filter) {
        filters.invoices = filter;
        return {
          select(projection) {
            projections.invoices = projection;
            return this;
          },
          sort() {
            return this;
          },
          limit() {
            return this;
          },
          lean: () => Promise.resolve([{
            invoiceNumber: "INV-001",
            amount: 99,
            tax: 0,
            total: 99,
            issuedAt: new Date("2026-01-01T00:00:00.000Z"),
            payment: secretMarker,
          }]),
        };
      },
    },
  });
  const service = createMembershipService(models);
  const result = await service.getMembershipDetails(
    ownerId,
    membershipId.toString()
  );

  assert.equal(result.membership.status, "pending");
  assert.equal(result.paymentHistory[0].status, "completed");
  assert.equal(result.member.email, "member@example.test");
  assert.equal(result.plan.name, "Monthly");
  assert.equal(result.invoiceHistory[0].invoiceNumber, "INV-001");
  assert.equal(JSON.stringify(result).includes(secretMarker), false);
  assert.deepEqual(filters.membership, {
    _id: membershipId.toString(),
    gym: { $in: [ownedGymId] },
  });
  assert.deepEqual(filters.member, { _id: memberId, role: "user" });
  assert.deepEqual(filters.plan, {
    _id: planId,
    gym: ownedGymId,
  });
  assert.deepEqual(filters.payments, {
    membership: membershipId,
    user: memberId,
  });
  assert.deepEqual(filters.invoices, {
    membership: membershipId,
    user: memberId,
  });
  assert.equal(projections.member, "name email phone profileImage");
  assert.equal(projections.payments, "amount currency status createdAt");
  assert.equal(
    projections.invoices,
    "invoiceNumber amount tax total issuedAt"
  );
  assert.deepEqual(Object.keys(result.member).sort(), [
    "email",
    "id",
    "name",
    "phone",
    "profileImage",
  ]);
});

test("membership service and routes expose no payment or membership status mutation", () => {
  const service = createMembershipService(createBaseModels());

  assert.deepEqual(Object.keys(service).sort(), [
    "getMembershipDetails",
    "listMemberships",
  ]);

  const detailRoutes = membershipRoutes.stack.filter(
    (layer) => layer.route?.path === "/:membershipId"
  );
  assert.deepEqual(
    detailRoutes.map((layer) => Object.keys(layer.route.methods)[0]).sort(),
    ["get", "patch"]
  );
  const patchRoute = detailRoutes.find((layer) => layer.route.methods.patch);
  assert.equal(patchRoute.route.stack.at(-1).handle.name, "membershipUpdateUnavailable");

  let responseStatus;
  let responseBody;
  membershipUpdateUnavailable({}, {
    status(status) {
      responseStatus = status;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  });

  assert.equal(responseStatus, 501);
  assert.equal(responseBody.success, false);
  assert.match(responseBody.message, /not supported through this endpoint/i);
});

test("effective membership uses a half-open interval and filters after deriving status", async () => {
  const { getEffectiveMembershipStatus } = await import("../utils/membershipStatus.js");
  const term = { status: "active", startDate: new Date(1), endDate: new Date(2) };
  assert.equal(getEffectiveMembershipStatus(term, new Date(0)), "upcoming");
  assert.equal(getEffectiveMembershipStatus(term, new Date(1)), "active");
  assert.equal(getEffectiveMembershipStatus(term, new Date(2)), "expired");
  assert.equal(getEffectiveMembershipStatus({ ...term, status: "pending" }, new Date(3)), "pending");
  const pipeline = buildMembershipListPipeline({ gymIds: [], filters: { membershipStatus: "expired" } });
  assert.equal(pipeline[0].$match.status, undefined);
  assert.ok(pipeline[1].$set.status.$switch);
  assert.equal(pipeline[2].$match.status, "expired");
});
