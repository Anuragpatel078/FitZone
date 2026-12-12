import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import dashboardRoutes from "../routes/v1/dashboard.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createDashboardOverviewService } from "../services/dashboardOverview.service.js";
import { parseDashboardQuery } from "../validators/dashboard.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const secondGymId = new mongoose.Types.ObjectId();
const foreignGymId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const paymentId = new mongoose.Types.ObjectId();
const attendanceId = new mongoose.Types.ObjectId();
const fixedNow = new Date("2026-04-05T12:30:00.000Z");
const startDate = new Date("2026-04-01T00:00:00.000Z");
const endDate = new Date("2026-04-05T00:00:00.000Z");

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
    return this;
  },
  sort(order) {
    handlers.sort?.(order);
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

const createModels = ({
  gyms = [
    { _id: ownedGymId, name: "North Gym" },
    { _id: secondGymId, name: "South Gym" },
  ],
  membershipSummary = [{}],
  revenueRows = [],
  recentPaymentRows = [],
  attendanceTodayRows = [],
  recentAttendanceRows = [],
  onGymFilter,
  onMembershipPipeline,
  onRevenuePipeline,
  onRecentPaymentsPipeline,
  onAttendanceTodayPipeline,
  onRecentAttendancePipeline,
} = {}) => ({
  GymModel: {
    find(filter) {
      onGymFilter?.(filter);
      return createQuery(gyms, {
        select: onGymFilter?.select,
      });
    },
  },
  MembershipModel: {
    collection: { name: "memberships" },
    aggregate(pipeline) {
      onMembershipPipeline?.(pipeline);
      return Promise.resolve(membershipSummary);
    },
  },
  MembershipPlanModel: {
    collection: { name: "membershipplans" },
  },
  UserModel: {
    collection: { name: "users" },
  },
  PaymentModel: {
    aggregate(pipeline) {
      if (pipeline[0]?.$match?.status === "completed") {
        onRevenuePipeline?.(pipeline);
        return Promise.resolve(revenueRows);
      }

      onRecentPaymentsPipeline?.(pipeline);
      return Promise.resolve(recentPaymentRows);
    },
  },
  AttendanceModel: {
    aggregate(pipeline) {
      if (pipeline[1]?.$group) {
        onAttendanceTodayPipeline?.(pipeline);
        return Promise.resolve(attendanceTodayRows);
      }

      onRecentAttendancePipeline?.(pipeline);
      return Promise.resolve(recentAttendanceRows);
    },
  },
  now: () => fixedNow,
});

const getOverview = (models, filters = {}) =>
  createDashboardOverviewService(models).getOverview(ownerId, filters);

test("dashboard query validates optional gym selection and paired bounded UTC dates", () => {
  assert.deepEqual(
    parseDashboardQuery({
      gymId: ownedGymId.toString(),
      startDate: "2026-04-01",
      endDate: "2026-04-05",
    }),
    {
      gymId: ownedGymId.toString(),
      startDate,
      endDate,
    }
  );
  assert.throws(() => parseDashboardQuery({ ownerId: ownerId.toString() }), {
    statusCode: 400,
  });
  assert.throws(() => parseDashboardQuery({ gymId: "invalid" }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseDashboardQuery({
      startDate: "2026-04-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseDashboardQuery({
      startDate: "2026-02-30",
      endDate: "2026-03-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseDashboardQuery({
      startDate: "2025-01-01",
      endDate: "2026-01-02",
    }),
    { statusCode: 400 }
  );
});

test("dashboard aggregates only gyms owned by the authenticated owner", async () => {
  let gymFilter;
  let membershipPipeline;
  let revenuePipeline;
  let attendancePipeline;
  const result = await getOverview(createModels({
    gyms: [
      { _id: ownedGymId, name: "North Gym" },
      { _id: secondGymId, name: "South Gym" },
    ],
    onGymFilter: (filter) => { gymFilter = filter; },
    onMembershipPipeline: (pipeline) => { membershipPipeline = pipeline; },
    onRevenuePipeline: (pipeline) => { revenuePipeline = pipeline; },
    onAttendanceTodayPipeline: (pipeline) => { attendancePipeline = pipeline; },
  }), {
    startDate,
    endDate,
  });

  assert.deepEqual(gymFilter, { owner: ownerId });
  assert.deepEqual(result.gyms.map((gym) => gym.id), [
    ownedGymId.toString(),
    secondGymId.toString(),
  ]);
  assert.deepEqual(membershipPipeline[0].$match.gym.$in, [
    ownedGymId,
    secondGymId,
  ]);
  assert.deepEqual(
    revenuePipeline[1].$lookup.pipeline[0].$match.gym.$in,
    [ownedGymId, secondGymId]
  );
  assert.deepEqual(attendancePipeline[0].$match.gym.$in, [
    ownedGymId,
    secondGymId,
  ]);
});

test("dashboard gym selection is explicit and rejects gyms outside owner scope", async () => {
  let selectedMembershipPipeline;
  const models = createModels({
    onMembershipPipeline: (pipeline) => {
      selectedMembershipPipeline = pipeline;
    },
  });
  const result = await getOverview(models, { gymId: ownedGymId.toString() });

  assert.equal(result.scope.gymId, ownedGymId.toString());
  assert.equal(result.scope.name, "North Gym");
  assert.deepEqual(selectedMembershipPipeline[0].$match.gym.$in, [ownedGymId]);

  await assert.rejects(
    getOverview(models, { gymId: foreignGymId.toString() }),
    { statusCode: 404 }
  );
});

test("dashboard reports completed revenue by currency and bounds it to the UTC period", async () => {
  let revenuePipeline;
  const result = await getOverview(createModels({
    revenueRows: [
      { _id: "INR", amount: 1250.5, paymentCount: 2 },
      { _id: "USD", amount: 10, paymentCount: 1 },
    ],
    onRevenuePipeline: (pipeline) => { revenuePipeline = pipeline; },
  }), { startDate, endDate });

  assert.deepEqual(revenuePipeline[0].$match, {
    status: "completed",
    updatedAt: {
      $gte: startDate,
      $lt: new Date("2026-04-06T00:00:00.000Z"),
    },
  });
  assert.deepEqual(result.summary.completedRevenue, [
    { currency: "INR", amount: 1250.5, paymentCount: 2 },
    { currency: "USD", amount: 10, paymentCount: 1 },
  ]);
});

test("dashboard expiring membership count covers the next fourteen days", async () => {
  let membershipPipeline;
  await getOverview(createModels({
    onMembershipPipeline: (pipeline) => { membershipPipeline = pipeline; },
  }));

  assert.deepEqual(
    membershipPipeline[1].$facet.expiringMemberships[0].$match,
    {
      status: "active",
      startDate: { $lte: fixedNow },
      endDate: {
        $gt: fixedNow,
        $lte: new Date("2026-04-19T12:30:00.000Z"),
      },
    }
  );
});

test("dashboard returns safe recent-record projections and derives only persisted activity", async () => {
  const createdAt = new Date("2026-04-04T08:00:00.000Z");
  const updatedAt = new Date("2026-04-04T09:00:00.000Z");
  let membershipPipeline;
  let recentPaymentsPipeline;
  let recentAttendancePipeline;
  const result = await getOverview(createModels({
    membershipSummary: [{
      memberCount: [{ total: 1 }],
      activeMemberships: [{ total: 1 }],
      expiringMemberships: [{ total: 1 }],
      recentMembers: [{
        _id: memberId,
        name: "Member One",
        email: "member@example.test",
        membershipStatus: "active",
        startDate: createdAt,
        endDate: new Date("2026-04-17T00:00:00.000Z"),
        planName: "Annual",
        createdAt,
        gym: ownedGymId,
        password: "must-not-be-serialized",
      }],
    }],
    recentPaymentRows: [{
      _id: paymentId,
      amount: 1250,
      currency: "INR",
      status: "completed",
      memberName: "Member One",
      planName: "Annual",
      createdAt,
      updatedAt,
      gym: ownedGymId,
      razorpayPaymentId: "must-not-be-serialized",
      idempotencyKey: "must-not-be-serialized",
    }],
    recentAttendanceRows: [{
      _id: attendanceId,
      checkIn: createdAt,
      checkOut: null,
      method: "manual",
      gym: ownedGymId,
      memberName: "Member One",
      userEmail: "must-not-be-serialized",
    }],
    onMembershipPipeline: (pipeline) => { membershipPipeline = pipeline; },
    onRecentPaymentsPipeline: (pipeline) => { recentPaymentsPipeline = pipeline; },
    onRecentAttendancePipeline: (pipeline) => { recentAttendancePipeline = pipeline; },
  }), { startDate, endDate });

  assert.deepEqual(result.recentMembers[0], {
    id: memberId.toString(),
    name: "Member One",
    email: "member@example.test",
    membershipStatus: "active",
    startDate: createdAt,
    endDate: new Date("2026-04-17T00:00:00.000Z"),
    planName: "Annual",
    createdAt,
    gymName: "North Gym",
  });
  assert.deepEqual(result.recentPayments[0], {
    id: paymentId.toString(),
    amount: 1250,
    currency: "INR",
    status: "completed",
    memberName: "Member One",
    planName: "Annual",
    createdAt,
    updatedAt,
    gymName: "North Gym",
  });
  assert.deepEqual(result.recentAttendance[0], {
    id: attendanceId.toString(),
    memberName: "Member One",
    checkIn: createdAt,
    checkOut: null,
    method: "manual",
    gymName: "North Gym",
  });
  assert.deepEqual(
    membershipPipeline[1].$facet.recentMembers[5].$lookup.pipeline[1].$project,
    { _id: 1, name: 1, email: 1 }
  );
  assert.deepEqual(recentPaymentsPipeline[0].$match, {
    updatedAt: {
      $gte: new Date("2026-04-01T00:00:00.000Z"),
      $lt: new Date("2026-04-06T00:00:00.000Z"),
    },
  });
  assert.deepEqual(
    recentAttendancePipeline[3].$lookup.pipeline[1].$project,
    { _id: 0, name: 1 }
  );
  assert.equal(result.recentActivity.length, 3);
  assert.equal(
    JSON.stringify(result).includes("must-not-be-serialized"),
    false
  );
});

test("dashboard owners without gyms receive a safe empty result without aggregations", async () => {
  let aggregationCalls = 0;
  const result = await getOverview(createModels({
    gyms: [],
    onMembershipPipeline: () => { aggregationCalls += 1; },
    onRevenuePipeline: () => { aggregationCalls += 1; },
    onRecentPaymentsPipeline: () => { aggregationCalls += 1; },
    onAttendanceTodayPipeline: () => { aggregationCalls += 1; },
    onRecentAttendancePipeline: () => { aggregationCalls += 1; },
  }));

  assert.equal(aggregationCalls, 0);
  assert.deepEqual(result.gyms, []);
  assert.equal(result.summary.totalMembers, 0);
  assert.equal(result.summary.activeMemberships, 0);
  assert.equal(result.summary.expiringMemberships, 0);
  assert.deepEqual(result.summary.completedRevenue, []);
  assert.deepEqual(result.recentActivity, []);
});

test("dashboard route requires owner access, disables caching, and is registered", () => {
  assert.equal(
    dashboardRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );
  const overviewRoute = dashboardRoutes.stack.find(
    (layer) => layer.route?.path === "/overview"
  );

  assert.ok(overviewRoute);
  assert.equal(Object.keys(overviewRoute.route.methods)[0], "get");
  assert.equal(
    overviewRoute.route.stack.some(
      (layer) => layer.handle.name === "validateDashboardQuery"
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === dashboardRoutes),
    true
  );

  let receivedError;
  authorizeRoles("owner")(
    { user: { role: "user" } },
    {},
    (error) => { receivedError = error; }
  );
  assert.equal(receivedError.statusCode, 403);
});
