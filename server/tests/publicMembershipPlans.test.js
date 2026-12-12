import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import publicMembershipPlansRoutes from "../routes/v1/public-membership-plans.routes.js";
import v1Routes from "../routes/v1/index.js";
import {
  createPublicMembershipPlansService,
} from "../services/publicMembershipPlans.service.js";
import {
  parsePublicMembershipPlanId,
} from "../validators/publicMembershipPlan.validator.js";

const publicGymId = new mongoose.Types.ObjectId();
const planId = new mongoose.Types.ObjectId();

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
    return this;
  },
  limit(limit) {
    handlers.limit?.(limit);
    return this;
  },
  sort(sort) {
    handlers.sort?.(sort);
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
  isPublished: true,
  gym: publicGymId,
  owner: new mongoose.Types.ObjectId(),
  internalNote: "private",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  ...overrides,
});

const createModels = ({ gyms = [{ _id: publicGymId }], plan = createPlan() } = {}) => ({
  GymModel: {
    find: () => createQuery(gyms),
  },
  MembershipPlanModel: {
    find: () => createQuery([plan]),
    findOne: () => createQuery(plan),
  },
});

test("public catalog selects the sole gym and only available plans", async () => {
  let gymQuery;
  let gymProjection;
  let gymLimit;
  let planQuery;
  let planProjection;
  let planSort;

  const service = createPublicMembershipPlansService({
    GymModel: {
      find(query) {
        gymQuery = query;
        return createQuery([{ _id: publicGymId }], {
          select: (value) => { gymProjection = value; },
          limit: (value) => { gymLimit = value; },
        });
      },
    },
    MembershipPlanModel: {
      find(query) {
        planQuery = query;
        return createQuery([createPlan()], {
          select: (value) => { planProjection = value; },
          sort: (value) => { planSort = value; },
        });
      },
    },
  });

  const result = await service.listAvailablePlans();

  assert.deepEqual(gymQuery, {});
  assert.equal(gymProjection, "_id");
  assert.equal(gymLimit, 2);
  assert.deepEqual(planQuery, {
    gym: publicGymId,
    isActive: true,
    isPublished: true,
  });
  assert.equal(
    planProjection,
    "name description duration price features isActive isPublished"
  );
  assert.deepEqual(planSort, { createdAt: -1, _id: -1 });
  assert.deepEqual(result, {
    plans: [{
      id: planId.toString(),
      name: "Strength 30",
      description: "Thirty days of gym access.",
      duration: 30,
      price: 999,
      features: ["Gym floor access"],
      isActive: true,
    }],
  });
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(JSON.stringify(result).includes(String(publicGymId)), false);
});

test("public plan details require an available plan in the public gym", async () => {
  let planQuery;
  const service = createPublicMembershipPlansService({
    ...createModels(),
    MembershipPlanModel: {
      findOne(query) {
        planQuery = query;
        return createQuery(createPlan());
      },
    },
  });

  const result = await service.getAvailablePlanDetails(planId.toString());

  assert.deepEqual(planQuery, {
    _id: planId.toString(),
    gym: publicGymId,
    isActive: true,
    isPublished: true,
  });
  assert.equal(result.plan.id, planId.toString());
  assert.equal("gym" in result.plan, false);
  assert.equal("owner" in result.plan, false);
});

test("unavailable and cross-gym plans are not publicly addressable", async () => {
  const service = createPublicMembershipPlansService({
    ...createModels(),
    MembershipPlanModel: {
      find: (query) => {
        assert.deepEqual(query, {
          gym: publicGymId,
          isActive: true,
          isPublished: true,
        });
        return createQuery([]);
      },
      findOne: (query) => {
        assert.equal(query.isActive, true);
        assert.equal(query.isPublished, true);
        assert.equal(query.gym, publicGymId);
        return createQuery(null);
      },
    },
  });

  assert.deepEqual(await service.listAvailablePlans(), { plans: [] });
  await assert.rejects(
    service.getAvailablePlanDetails(planId.toString()),
    { statusCode: 404 }
  );
});

test("catalog returns empty with no gym and fails closed for ambiguous gym scope", async () => {
  let planLookupCalled = false;
  const emptyService = createPublicMembershipPlansService(
    createModels({ gyms: [] })
  );
  assert.deepEqual(await emptyService.listAvailablePlans(), { plans: [] });

  const ambiguousService = createPublicMembershipPlansService({
    ...createModels({
      gyms: [{ _id: publicGymId }, { _id: new mongoose.Types.ObjectId() }],
    }),
    MembershipPlanModel: {
      find: () => {
        planLookupCalled = true;
        return createQuery([]);
      },
    },
  });

  await assert.rejects(
    ambiguousService.listAvailablePlans(),
    { statusCode: 409 }
  );
  assert.equal(planLookupCalled, false);
});

test("checkout plan IDs are validated before database lookup", () => {
  assert.equal(
    parsePublicMembershipPlanId(planId.toString()),
    planId.toString()
  );
  assert.throws(() => parsePublicMembershipPlanId("not-a-mongo-id"), {
    statusCode: 400,
  });
});

test("public routes are read-only, unprotected, no-store, and registered in v1", () => {
  assert.equal(
    publicMembershipPlansRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  const routeMethods = publicMembershipPlansRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: Object.keys(layer.route.methods),
      handlers: layer.route.stack.map((routeLayer) => routeLayer.handle.name),
    }));

  assert.deepEqual(
    routeMethods
      .map(({ path, methods }) => `${methods[0]} ${path}`)
      .sort(),
    ["get /", "get /:planId"]
  );
  assert.equal(
    routeMethods.every(({ handlers }) =>
      handlers.every((name) => !/auth|protect|csrf/i.test(name))
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === publicMembershipPlansRoutes),
    true
  );
});
