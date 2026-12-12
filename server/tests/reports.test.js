import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import reportsRoutes from "../routes/v1/reports.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createReportsService } from "../services/reports.service.js";
import { parseReportsQuery } from "../validators/reports.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const fixedNow = new Date("2026-04-05T12:30:00.000Z");

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

const createModels = ({
  gyms = [{ _id: ownedGymId }],
  payments = [],
  memberships = [{ activationDaily: [], statusSummary: [] }],
  attendance = [],
  onGymFilter,
  onPaymentsPipeline,
  onMembershipsPipeline,
  onAttendancePipeline,
} = {}) => ({
  GymModel: {
    find(filter) {
      onGymFilter?.(filter);
      return createQuery(gyms);
    },
  },
  PaymentModel: {
    aggregate(pipeline) {
      onPaymentsPipeline?.(pipeline);
      return Promise.resolve(payments);
    },
  },
  MembershipModel: {
    collection: { name: "memberships" },
    aggregate(pipeline) {
      onMembershipsPipeline?.(pipeline);
      return Promise.resolve(memberships);
    },
  },
  AttendanceModel: {
    aggregate(pipeline) {
      onAttendancePipeline?.(pipeline);
      return Promise.resolve(attendance);
    },
  },
  now: () => fixedNow,
});

test("reports query validates strict UTC dates and inclusive bounded ranges", () => {
  assert.deepEqual(
    parseReportsQuery({
      startDate: "2026-04-01",
      endDate: "2026-04-05",
    }),
    {
      startDate: new Date("2026-04-01T00:00:00.000Z"),
      endDate: new Date("2026-04-05T00:00:00.000Z"),
    }
  );
  assert.throws(() => parseReportsQuery({ startDate: "2026-04-01" }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseReportsQuery({
      startDate: "2026-02-30",
      endDate: "2026-03-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseReportsQuery({
      startDate: "2026-04-06",
      endDate: "2026-04-05",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseReportsQuery({
      startDate: "2025-01-01",
      endDate: "2026-01-02",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseReportsQuery({
      startDate: "2026-04-01",
      endDate: "2026-04-05",
      ownerId: ownerId.toString(),
    }),
    { statusCode: 400 }
  );
});

test("reports aggregate completed revenue, activations, states, and attendance by UTC day", async () => {
  let gymFilter;
  let paymentPipeline;
  let membershipPipeline;
  let attendancePipeline;
  const service = createReportsService(createModels({
    payments: [
      {
        _id: { date: "2026-04-04", currency: "INR" },
        amount: 1000,
        paymentCount: 2,
      },
      {
        _id: { date: "2026-04-05", currency: "INR" },
        amount: 200.5,
        paymentCount: 1,
      },
      {
        _id: { date: "2026-04-04", currency: "USD" },
        amount: 10,
        paymentCount: 1,
      },
    ],
    memberships: [{
      activationDaily: [
        { _id: "2026-04-03", activated: 1 },
        { _id: "2026-04-05", activated: 2 },
      ],
      statusSummary: [{ _id: null, currentActive: 5, expired: 3 }],
    }],
    attendance: [
      { _id: "2026-04-03", visits: 3, checkedOut: 2 },
      { _id: "2026-04-05", visits: 1, checkedOut: 1 },
    ],
    onGymFilter: (filter) => { gymFilter = filter; },
    onPaymentsPipeline: (pipeline) => { paymentPipeline = pipeline; },
    onMembershipsPipeline: (pipeline) => { membershipPipeline = pipeline; },
    onAttendancePipeline: (pipeline) => { attendancePipeline = pipeline; },
  }));
  const report = await service.getReports(ownerId, {
    startDate: new Date("2026-04-03T00:00:00.000Z"),
    endDate: new Date("2026-04-05T00:00:00.000Z"),
  });

  assert.deepEqual(gymFilter, { owner: ownerId });
  assert.deepEqual(paymentPipeline[0].$match, {
    status: "completed",
    updatedAt: {
      $gte: new Date("2026-04-03T00:00:00.000Z"),
      $lt: new Date("2026-04-06T00:00:00.000Z"),
    },
  });
  assert.equal(paymentPipeline[1].$lookup.from, "memberships");
  assert.deepEqual(
    paymentPipeline[1].$lookup.pipeline[0].$match.$expr.$and,
    [
      { $eq: ["$_id", "$$membershipId"] },
      { $eq: ["$user", "$$paymentUserId"] },
      { $in: ["$gym", [ownedGymId]] },
    ]
  );
  assert.deepEqual(membershipPipeline[0].$match, {
    gym: { $in: [ownedGymId] },
  });
  assert.deepEqual(attendancePipeline[0].$match, {
    gym: { $in: [ownedGymId] },
    attendanceDate: {
      $gte: new Date("2026-04-03T00:00:00.000Z"),
      $lt: new Date("2026-04-06T00:00:00.000Z"),
    },
  });

  assert.deepEqual(report.period, {
    startDate: "2026-04-03",
    endDate: "2026-04-05",
    timeZone: "UTC",
    endInclusive: true,
  });
  assert.deepEqual(report.revenue, {
    dateBasis: "payment.updatedAt",
    paymentCount: 4,
    currencies: [
      {
        currency: "INR",
        amount: 1200.5,
        paymentCount: 3,
        daily: [
          { date: "2026-04-03", amount: 0, paymentCount: 0 },
          { date: "2026-04-04", amount: 1000, paymentCount: 2 },
          { date: "2026-04-05", amount: 200.5, paymentCount: 1 },
        ],
      },
      {
        currency: "USD",
        amount: 10,
        paymentCount: 1,
        daily: [
          { date: "2026-04-03", amount: 0, paymentCount: 0 },
          { date: "2026-04-04", amount: 10, paymentCount: 1 },
          { date: "2026-04-05", amount: 0, paymentCount: 0 },
        ],
      },
    ],
  });
  assert.deepEqual(report.memberships, {
    activationDateBasis: "membership.updatedAt",
    activated: 3,
    currentActive: 5,
    expired: 3,
    daily: [
      { date: "2026-04-03", activated: 1 },
      { date: "2026-04-04", activated: 0 },
      { date: "2026-04-05", activated: 2 },
    ],
  });
  assert.deepEqual(report.attendance, {
    visits: 4,
    checkedOut: 3,
    daily: [
      {
        date: "2026-04-03",
        visits: 3,
        checkedOut: 2,
        withoutCheckout: 1,
      },
      {
        date: "2026-04-04",
        visits: 0,
        checkedOut: 0,
        withoutCheckout: 0,
      },
      {
        date: "2026-04-05",
        visits: 1,
        checkedOut: 1,
        withoutCheckout: 0,
      },
    ],
  });
});

test("reports return zero-filled UTC summaries for empty results", async () => {
  const service = createReportsService(createModels({
    payments: [],
    memberships: [{ activationDaily: [], statusSummary: [] }],
    attendance: [],
  }));
  const report = await service.getReports(ownerId, {
    startDate: new Date("2026-04-01T00:00:00.000Z"),
    endDate: new Date("2026-04-02T00:00:00.000Z"),
  });

  assert.equal(report.revenue.paymentCount, 0);
  assert.deepEqual(report.revenue.currencies, []);
  assert.equal(report.memberships.activated, 0);
  assert.equal(report.memberships.currentActive, 0);
  assert.equal(report.memberships.expired, 0);
  assert.deepEqual(report.memberships.daily, [
    { date: "2026-04-01", activated: 0 },
    { date: "2026-04-02", activated: 0 },
  ]);
  assert.equal(report.attendance.visits, 0);
  assert.deepEqual(report.attendance.daily, [
    {
      date: "2026-04-01",
      visits: 0,
      checkedOut: 0,
      withoutCheckout: 0,
    },
    {
      date: "2026-04-02",
      visits: 0,
      checkedOut: 0,
      withoutCheckout: 0,
    },
  ]);
});

test("owners without gyms receive empty reports without running tenant aggregations", async () => {
  let aggregationCalls = 0;
  const service = createReportsService(createModels({
    gyms: [],
    onPaymentsPipeline: () => { aggregationCalls += 1; },
    onMembershipsPipeline: () => { aggregationCalls += 1; },
    onAttendancePipeline: () => { aggregationCalls += 1; },
  }));
  const report = await service.getReports(ownerId, {
    startDate: new Date("2026-04-05T00:00:00.000Z"),
    endDate: new Date("2026-04-05T00:00:00.000Z"),
  });

  assert.equal(aggregationCalls, 0);
  assert.equal(report.revenue.paymentCount, 0);
  assert.equal(report.memberships.currentActive, 0);
  assert.equal(report.attendance.visits, 0);
});

test("reports route is owner-only, no-store, and registered", () => {
  assert.equal(
    reportsRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  const reportRoute = reportsRoutes.stack.find(
    (layer) => layer.route?.path === "/"
  );
  assert.ok(reportRoute);
  assert.equal(Object.keys(reportRoute.route.methods)[0], "get");
  assert.equal(
    reportRoute.route.stack.some(
      (layer) => layer.handle.name === "validateReportsQuery"
    ),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === reportsRoutes),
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
