import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import {
  createMembershipPlansService,
} from "../services/membershipPlans.service.js";
import membershipPlansRoutes from "../routes/v1/membership-plans.routes.js";
import v1Routes from "../routes/v1/index.js";
import {
  parseMembershipPlanCreate,
  parseMembershipPlanId,
  parseMembershipPlanListQuery,
  parseMembershipPlanUpdate,
} from "../validators/membershipPlan.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const secondOwnedGymId = new mongoose.Types.ObjectId();
const foreignGymId = new mongoose.Types.ObjectId();
const planId = new mongoose.Types.ObjectId();
const userCollection = "users";

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
    return this;
  },
  sort(sort) {
    handlers.sort?.(sort);
    return this;
  },
  skip(skip) {
    handlers.skip?.(skip);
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
  description: "Thirty days of gym access.",
  duration: 30,
  price: 999,
  features: ["Gym floor access"],
  isActive: true,
  gym: ownedGymId,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  ...overrides,
});

const createBaseModels = (overrides = {}) => ({
  GymModel: {
    find: () => createQuery([{ _id: ownedGymId }]),
  },
  MembershipModel: {
    exists: async () => null,
  },
  MembershipPlanModel: {
    countDocuments: async () => 0,
    create: async (plan) => createPlan(plan),
    find: () => createQuery([]),
    findOne: () => createQuery(null),
    findOneAndUpdate: () => createQuery(null),
  },
  ...overrides,
});

test("owner authorization permits owners and denies non-owners", () => {
  const authorize = (user) => {
    let receivedError;
    authorizeRoles("owner")({ user }, {}, (error) => {
      receivedError = error;
    });

    return receivedError;
  };

  assert.equal(authorize({ role: "owner" }), undefined);
  assert.equal(authorize({ role: "user" }).statusCode, 403);
  assert.equal(authorize(null).statusCode, 401);
});

test("plan list query validates bounded pagination, search, availability and scope", () => {
  assert.deepEqual(
    parseMembershipPlanListQuery({
      page: "2",
      limit: "25",
      search: " Strength ",
      isActive: "false",
    }),
    {
      page: 2,
      limit: 25,
      search: "Strength",
      isActive: false,
    }
  );
  assert.equal(
    parseMembershipPlanListQuery({ isActive: "all" }).isActive,
    undefined
  );

  assert.throws(() => parseMembershipPlanListQuery({ page: "0" }), {
    statusCode: 400,
  });
  assert.throws(() => parseMembershipPlanListQuery({ limit: "101" }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseMembershipPlanListQuery({ search: "x".repeat(101) }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanListQuery({ isActive: "yes" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanListQuery({ gymId: foreignGymId.toString() }),
    { statusCode: 400 }
  );
});

test("plan create and update validators enforce schema fields and reject ownership edits", () => {
  assert.deepEqual(
    parseMembershipPlanCreate({
      name: "  Strength 30 ",
      duration: 30,
      price: 999,
      description: " Thirty days of access. ",
      features: [" Access to gym floor "],
    }),
    {
      name: "Strength 30",
      duration: 30,
      price: 999,
      description: "Thirty days of access.",
      features: ["Access to gym floor"],
      isActive: true,
    }
  );
  assert.deepEqual(
    parseMembershipPlanUpdate({ isActive: false, price: 0.01 }),
    { isActive: false, price: 0.01 }
  );
  assert.equal(parseMembershipPlanId(planId.toString()), planId.toString());

  assert.throws(
    () => parseMembershipPlanCreate({ name: "Plan", duration: 30 }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanCreate({
      name: "Plan",
      duration: 1.5,
      price: 1,
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanCreate({
      name: "Plan",
      duration: 1,
      price: -1,
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanUpdate({ features: ["x".repeat(201)] }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanUpdate({ features: Array(51).fill("Feature") }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanUpdate({ gym: foreignGymId.toString() }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanUpdate({ isActive: "false" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanUpdate({}),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMembershipPlanId("not-an-id"),
    { statusCode: 400 }
  );
});

test("plan listing is scoped to owner gyms and applies deterministic pagination", async () => {
  let ownerFilter;
  let countFilter;
  let findFilter;
  let sortValue;
  let skipValue;
  let limitValue;
  const plan = createPlan();
  const models = createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId }]);
      },
    },
    MembershipPlanModel: {
      async countDocuments(filter) {
        countFilter = filter;
        return 26;
      },
      find(filter) {
        findFilter = filter;
        return createQuery([plan], {
          sort: (value) => { sortValue = value; },
          skip: (value) => { skipValue = value; },
          limit: (value) => { limitValue = value; },
        });
      },
    },
  });
  const service = createMembershipPlansService(models);
  const result = await service.listPlans(
    ownerId,
    parseMembershipPlanListQuery({
      page: "2",
      limit: "10",
      search: "Strength.*",
      isActive: "true",
    })
  );

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.deepEqual(findFilter.gym, { $in: [ownedGymId] });
  assert.equal(findFilter.isActive, true);
  assert.equal(findFilter.$or[0].name.test("strength.*"), true);
  assert.equal(findFilter.$or[0].name.test("strengthABC"), false);
  assert.equal(findFilter.$or[1].description.test("strength.*"), true);
  assert.deepEqual(countFilter, findFilter);
  assert.deepEqual(sortValue, { createdAt: -1, _id: -1 });
  assert.equal(skipValue, 10);
  assert.equal(limitValue, 10);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    total: 26,
    totalPages: 3,
  });
  assert.equal("gym" in result.plans[0], false);
});

test("plan details deny cross-gym access", async () => {
  let planFilter;
  const service = createMembershipPlansService(createBaseModels({
    MembershipPlanModel: {
      findOne(filter) {
        planFilter = filter;
        return createQuery(null);
      },
    },
  }));

  await assert.rejects(
    service.getPlanDetails(ownerId, planId.toString()),
    { statusCode: 404 }
  );
  assert.deepEqual(planFilter, {
    _id: planId.toString(),
    gym: { $in: [ownedGymId] },
  });
});

test("plan updates cannot reach a plan outside the owner's gyms", async () => {
  let planFilter;
  const service = createMembershipPlansService(createBaseModels({
    MembershipPlanModel: {
      findOne(filter) {
        planFilter = filter;
        return createQuery(null);
      },
      findOneAndUpdate: () => assert.fail(
        "An out-of-scope plan must not be updated."
      ),
    },
  }));

  await assert.rejects(
    service.updatePlan(ownerId, planId.toString(), { isActive: false }),
    { statusCode: 404 }
  );
  assert.deepEqual(planFilter, {
    _id: planId.toString(),
    gym: { $in: [ownedGymId] },
  });
});

test("plan creation derives its gym from the authenticated owner", async () => {
  let ownerFilter;
  let createdPlan;
  const service = createMembershipPlansService(createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId }]);
      },
    },
    MembershipPlanModel: {
      async create(fields) {
        createdPlan = fields;
        return createPlan({ ...fields, _id: planId });
      },
    },
  }));

  const result = await service.createPlan(ownerId, {
    name: "Strength 30",
    duration: 30,
    price: 999,
    features: [],
    isActive: true,
  });

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.equal(createdPlan.gym, ownedGymId);
  assert.equal(result.plan.id, planId.toString());
  assert.equal("gym" in result.plan, false);
});

test("plan creation rejects ambiguous multi-gym owners and translates duplicate names", async () => {
  let createCalled = false;
  const multipleGymService = createMembershipPlansService(createBaseModels({
    GymModel: {
      find: () => createQuery([
        { _id: ownedGymId },
        { _id: secondOwnedGymId },
      ]),
    },
    MembershipPlanModel: {
      create: async () => {
        createCalled = true;
      },
    },
  }));

  await assert.rejects(
    multipleGymService.createPlan(ownerId, {
      name: "Strength 30",
      duration: 30,
      price: 999,
      features: [],
      isActive: true,
    }),
    { statusCode: 409 }
  );
  assert.equal(createCalled, false);

  const duplicateService = createMembershipPlansService(createBaseModels({
    MembershipPlanModel: {
      create: async () => {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      },
    },
  }));

  await assert.rejects(
    duplicateService.createPlan(ownerId, {
      name: "Strength 30",
      duration: 30,
      price: 999,
      features: [],
      isActive: true,
    }),
    { statusCode: 409 }
  );
});

test("referenced plans keep historical details immutable while availability remains editable", async () => {
  const plan = createPlan();
  const membershipFilter = {};
  const planUpdateCalls = [];
  const membershipMutationCalls = [];
  const models = createBaseModels({
    MembershipModel: {
      async exists(filter) {
        Object.assign(membershipFilter, filter);
        return { _id: new mongoose.Types.ObjectId() };
      },
      updateOne: (...args) => membershipMutationCalls.push(args),
      updateMany: (...args) => membershipMutationCalls.push(args),
      deleteMany: (...args) => membershipMutationCalls.push(args),
    },
    MembershipPlanModel: {
      findOne: () => createQuery(plan),
      findOneAndUpdate(filter, update, options) {
        planUpdateCalls.push({ filter, update, options });
        return createQuery(createPlan({ ...plan, ...update.$set }));
      },
    },
  });
  const service = createMembershipPlansService(models);

  await assert.rejects(
    service.updatePlan(ownerId, planId.toString(), { price: 1200 }),
    { statusCode: 409 }
  );
  assert.equal(planUpdateCalls.length, 0);

  const result = await service.updatePlan(
    ownerId,
    planId.toString(),
    { isActive: false }
  );

  assert.deepEqual(membershipFilter, {
    membershipPlan: planId,
    gym: ownedGymId,
  });
  assert.deepEqual(planUpdateCalls[0].filter, {
    _id: planId,
    gym: ownedGymId,
  });
  assert.deepEqual(planUpdateCalls[0].update, { $set: { isActive: false } });
  assert.equal(planUpdateCalls[0].options.runValidators, true);
  assert.equal(result.plan.isActive, false);
  assert.deepEqual(membershipMutationCalls, []);
});

test("membership plan routes are owner-scoped, protected for writes, and non-destructive", () => {
  assert.equal(
    membershipPlansRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  const routeMethods = membershipPlansRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: Object.keys(layer.route.methods),
      handlers: layer.route.stack.map((routeLayer) => routeLayer.handle.name),
    }));

  assert.deepEqual(
    routeMethods.map(({ path, methods }) => `${methods[0]} ${path}`).sort(),
    ["get /", "get /:planId", "patch /:planId", "post /"].sort()
  );
  assert.equal(
    routeMethods.find(({ methods }) => methods[0] === "post")
      .handlers.includes("requireCsrfToken"),
    true
  );
  assert.equal(
    routeMethods.find(({ methods }) => methods[0] === "patch")
      .handlers.includes("requireCsrfToken"),
    true
  );
  assert.equal(
    membershipPlansRoutes.stack.some(
      (layer) => layer.route?.methods.delete
    ),
    false
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === membershipPlansRoutes),
    true
  );
});

test("payable prices require a positive whole number of paise", () => {
  for (const price of [0, -1, 0.001, 29.999, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => parseMembershipPlanUpdate({ price }), { statusCode: 400 });
    assert.throws(() => parseMembershipPlanCreate({ name: "Gym", duration: 30, price }), { statusCode: 400 });
  }
  assert.deepEqual(parseMembershipPlanUpdate({ price: 19.99 }), { price: 19.99 });
});
