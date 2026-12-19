import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import attendanceRoutes from "../routes/v1/attendance.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createAttendanceService } from "../services/attendance.service.js";
import {
  parseAttendanceId,
  parseAttendanceListQuery,
  parseAttendanceSummaryQuery,
  parseManualCheckIn,
} from "../validators/attendance.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const secondOwnedGymId = new mongoose.Types.ObjectId();
const foreignGymId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const attendanceId = new mongoose.Types.ObjectId();
const membershipId = new mongoose.Types.ObjectId();
const fixedNow = new Date("2026-04-05T12:30:00.000Z");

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

const createMember = (overrides = {}) => ({
  _id: memberId,
  name: "Gym Member",
  email: "member@example.com",
  phone: "+1 555 123 4567",
  profileImage: null,
  isActive: true,
  role: "user",
  password: "must-not-be-selected",
  ...overrides,
});

const createAttendance = (overrides = {}) => ({
  _id: attendanceId,
  user: memberId,
  gym: ownedGymId,
  checkIn: new Date("2026-04-05T08:30:00.000Z"),
  checkOut: null,
  attendanceDate: new Date("2026-04-05T00:00:00.000Z"),
  method: "manual",
  createdAt: new Date("2026-04-05T08:30:00.000Z"),
  updatedAt: new Date("2026-04-05T08:30:00.000Z"),
  internalNote: "must-not-be-serialized",
  ...overrides,
});

const createBaseModels = (overrides = {}) => ({
  AttendanceModel: {
    aggregate: async () => [],
    countDocuments: async () => 0,
    create: async (fields) => createAttendance(fields),
    find: () => createQuery([]),
    findOne: () => createQuery(null),
    findOneAndUpdate: () => createQuery(null),
  },
  GymModel: {
    find: () => createQuery([{ _id: ownedGymId, name: "FitZone" }]),
  },
  MembershipModel: {
    exists: async () => ({ _id: membershipId }),
  },
  UserModel: {
    find: () => createQuery([createMember()]),
    findOne: () => createQuery(createMember()),
  },
  ...overrides,
});

test("owner authorization permits owners and denies members", () => {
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

test("attendance list validates bounded pagination, date ranges, and member IDs", () => {
  assert.deepEqual(
    parseAttendanceListQuery({
      page: "2",
      limit: "25",
      startDate: "2026-04-01",
      endDate: "2026-04-30",
      memberId: memberId.toString(),
    }),
    {
      page: 2,
      limit: 25,
      startDate: new Date("2026-04-01T00:00:00.000Z"),
      endDate: new Date("2026-04-30T00:00:00.000Z"),
      memberId: memberId.toString(),
      search: undefined,
    }
  );
  assert.deepEqual(parseAttendanceListQuery({ page: "1" }), {
    page: 1,
    limit: 20,
    startDate: undefined,
    endDate: undefined,
    memberId: undefined,
    search: undefined,
  });
  assert.equal(
    parseAttendanceListQuery({ search: "  Ana " }).search,
    "Ana"
  );

  assert.throws(() => parseAttendanceListQuery({ page: "0" }), {
    statusCode: 400,
  });
  assert.throws(() => parseAttendanceListQuery({ limit: "101" }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseAttendanceListQuery({ startDate: "2026-04-01" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({
      startDate: "2026-02-30",
      endDate: "2026-03-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({
      startDate: "2026-04-02",
      endDate: "2026-04-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({
      startDate: "2025-01-01",
      endDate: "2026-01-02",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({ memberId: "invalid" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({ search: "x".repeat(101) }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({ search: ["Alex"] }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceListQuery({ gymId: foreignGymId.toString() }),
    { statusCode: 400 }
  );
});

test("attendance summary accepts one UTC day or a bounded inclusive date range", () => {
  assert.deepEqual(
    parseAttendanceSummaryQuery({ date: "2026-04-05" }),
    {
      startDate: new Date("2026-04-05T00:00:00.000Z"),
      endDate: new Date("2026-04-05T00:00:00.000Z"),
    }
  );
  assert.deepEqual(
    parseAttendanceSummaryQuery({
      startDate: "2026-04-01",
      endDate: "2026-04-03",
    }),
    {
      startDate: new Date("2026-04-01T00:00:00.000Z"),
      endDate: new Date("2026-04-03T00:00:00.000Z"),
    }
  );
  assert.throws(() => parseAttendanceSummaryQuery({}), {
    statusCode: 400,
  });
  assert.throws(
    () => parseAttendanceSummaryQuery({
      date: "2026-04-05",
      startDate: "2026-04-01",
      endDate: "2026-04-05",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceSummaryQuery({
      startDate: "2026-04-02",
      endDate: "2026-04-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAttendanceSummaryQuery({
      startDate: "2025-01-01",
      endDate: "2026-01-02",
    }),
    { statusCode: 400 }
  );
});

test("attendance and member IDs and manual check-in fields are strictly validated", () => {
  assert.equal(parseAttendanceId(attendanceId.toString()), attendanceId.toString());
  assert.throws(() => parseAttendanceId("invalid"), { statusCode: 400 });
  assert.deepEqual(
    parseManualCheckIn({
      memberId: memberId.toString(),
      gymId: ownedGymId.toString(),
    }),
    {
      memberId: memberId.toString(),
      gymId: ownedGymId.toString(),
    }
  );
  assert.deepEqual(parseManualCheckIn({ memberId: memberId.toString() }), {
    memberId: memberId.toString(),
    gymId: undefined,
  });
  assert.throws(() => parseManualCheckIn({ gymId: ownedGymId.toString() }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseManualCheckIn({
      memberId: memberId.toString(),
      checkIn: "2026-04-05T08:00:00Z",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseManualCheckIn({
      memberId: memberId.toString(),
      method: "QR",
    }),
    { statusCode: 400 }
  );
});

test("attendance listing is owner-gym scoped, projected safely, and paginated", async () => {
  let ownerFilter;
  let countFilter;
  let findFilter;
  let projection;
  let sortValue;
  let skipValue;
  let limitValue;
  let userProjection;
  const record = createAttendance();
  const service = createAttendanceService(createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId, name: "FitZone" }]);
      },
    },
    AttendanceModel: {
      async countDocuments(filter) {
        countFilter = filter;
        return 21;
      },
      find(filter) {
        findFilter = filter;
        return createQuery([record], {
          select: (value) => { projection = value; },
          sort: (value) => { sortValue = value; },
          skip: (value) => { skipValue = value; },
          limit: (value) => { limitValue = value; },
        });
      },
    },
    UserModel: {
      find(filter) {
        userProjection = filter;
        return createQuery([createMember()], {
          select: (value) => { userProjection.projection = value; },
        });
      },
    },
  }));
  const result = await service.listAttendance(ownerId, {
    page: 2,
    limit: 10,
    startDate: new Date("2026-04-01T00:00:00.000Z"),
    endDate: new Date("2026-04-05T00:00:00.000Z"),
    memberId: memberId.toString(),
  });

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.deepEqual(findFilter.gym, { $in: [ownedGymId] });
  assert.equal(findFilter.user, memberId.toString());
  assert.deepEqual(findFilter.attendanceDate, {
    $gte: new Date("2026-04-01T00:00:00.000Z"),
    $lt: new Date("2026-04-06T00:00:00.000Z"),
  });
  assert.deepEqual(countFilter, findFilter);
  assert.equal(projection, "user gym checkIn checkOut attendanceDate method createdAt updatedAt");
  assert.deepEqual(sortValue, {
    attendanceDate: -1,
    checkIn: -1,
    _id: -1,
  });
  assert.equal(skipValue, 10);
  assert.equal(limitValue, 10);
  assert.deepEqual(userProjection, {
    _id: { $in: [memberId] },
    role: "user",
    projection: "_id name email phone profileImage isActive",
  });
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    total: 21,
    totalPages: 3,
  });
  assert.equal(result.attendance[0].member.email, "member@example.com");
  assert.equal(result.attendance[0].gymId, ownedGymId.toString());
  assert.equal("internalNote" in result.attendance[0], false);
  assert.equal("password" in result.attendance[0].member, false);
});

test("attendance search is escaped and restricted to matching member records", async () => {
  let memberSearchFilter;
  let attendanceFilter;
  const service = createAttendanceService(createBaseModels({
    UserModel: {
      find(filter) {
        if (filter.$or) {
          memberSearchFilter = filter;
          return createQuery([{ _id: memberId }]);
        }

        return createQuery([createMember()]);
      },
    },
    AttendanceModel: {
      countDocuments: async (filter) => {
        attendanceFilter = filter;
        return 1;
      },
      find(filter) {
        attendanceFilter = filter;
        return createQuery([createAttendance()]);
      },
    },
  }));

  const result = await service.listAttendance(ownerId, {
    page: 1,
    limit: 20,
    search: "a.+",
  });

  assert.equal(memberSearchFilter.role, "user");
  assert.deepEqual(memberSearchFilter.$or[0], {
    name: { $regex: "a\\.\\+", $options: "i" },
  });
  assert.deepEqual(attendanceFilter.user, { $in: [memberId] });
  assert.equal(result.attendance.length, 1);
});

test("attendance gym options expose only owner-scoped IDs and names", async () => {
  let ownerFilter;
  let projection;
  const service = createAttendanceService(createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery(
          [{ _id: ownedGymId, name: "FitZone", owner: ownerId }],
          { select: (value) => { projection = value; } }
        );
      },
    },
  }));

  const result = await service.listOwnedGyms(ownerId);

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.equal(projection, "_id name");
  assert.deepEqual(result, {
    gyms: [{ id: ownedGymId.toString(), name: "FitZone" }],
  });
});

test("attendance details hide records belonging to another owner's gym", async () => {
  let attendanceFilter;
  const service = createAttendanceService(createBaseModels({
    AttendanceModel: {
      findOne(filter) {
        attendanceFilter = filter;
        return createQuery(null);
      },
    },
  }));

  await assert.rejects(
    service.getAttendanceDetails(ownerId, attendanceId.toString()),
    { statusCode: 404 }
  );
  assert.deepEqual(attendanceFilter, {
    _id: attendanceId.toString(),
    gym: { $in: [ownedGymId] },
  });
});

test("manual check-in derives a UTC calendar day and requires a current active membership", async () => {
  let ownerFilter;
  let membershipFilter;
  let createdAttendance;
  let userFilter;
  const checkInTime = new Date("2026-04-05T00:30:00+05:30");
  const service = createAttendanceService(createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId, name: "FitZone" }]);
      },
    },
    MembershipModel: {
      async exists(filter) {
        membershipFilter = filter;
        return { _id: membershipId };
      },
    },
    UserModel: {
      findOne(filter) {
        userFilter = filter;
        return createQuery(createMember());
      },
    },
    AttendanceModel: {
      async create(fields) {
        createdAttendance = fields;
        return createAttendance({ ...fields });
      },
    },
    now: () => checkInTime,
  }));
  const result = await service.checkInMember(ownerId, {
    memberId: memberId.toString(),
    gymId: undefined,
  });

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.deepEqual(userFilter, { _id: memberId.toString(), role: "user" });
  assert.deepEqual(membershipFilter, {
    user: memberId.toString(),
    gym: ownedGymId,
    status: "active",
    startDate: { $lte: checkInTime },
    endDate: { $gt: checkInTime },
  });
  assert.deepEqual(createdAttendance, {
    user: memberId.toString(),
    gym: ownedGymId,
    checkIn: checkInTime,
    attendanceDate: new Date("2026-04-04T00:00:00.000Z"),
    method: "manual",
  });
  assert.equal(result.attendance.method, "manual");
  assert.equal(result.attendance.attendanceDate.toISOString(), "2026-04-04T00:00:00.000Z");
  assert.equal(result.attendance.member.name, "Gym Member");
});

test("manual check-in rejects unavailable members and members without current membership", async () => {
  let createCalled = false;
  const inactiveMemberService = createAttendanceService(createBaseModels({
    UserModel: {
      findOne: () => createQuery(createMember({ isActive: false })),
    },
    AttendanceModel: {
      create: async () => {
        createCalled = true;
      },
    },
  }));

  await assert.rejects(
    inactiveMemberService.checkInMember(ownerId, { memberId }),
    { statusCode: 404 }
  );
  assert.equal(createCalled, false);

  let membershipFilter;
  const noMembershipService = createAttendanceService(createBaseModels({
    MembershipModel: {
      async exists(filter) {
        membershipFilter = filter;
        return null;
      },
    },
    AttendanceModel: {
      create: async () => {
        createCalled = true;
      },
    },
    now: () => fixedNow,
  }));

  await assert.rejects(
    noMembershipService.checkInMember(ownerId, { memberId }),
    { statusCode: 409 }
  );
  assert.equal(membershipFilter.status, "active");
  assert.deepEqual(membershipFilter.endDate, { $gt: fixedNow });
  assert.equal(createCalled, false);
});

test("manual check-in requires an owner-selected gym when the owner has multiple gyms", async () => {
  let userLookup = false;
  const service = createAttendanceService(createBaseModels({
    GymModel: {
      find: () => createQuery([
        { _id: ownedGymId, name: "First Gym" },
        { _id: secondOwnedGymId, name: "Second Gym" },
      ]),
    },
    UserModel: {
      findOne: () => {
        userLookup = true;
        return createQuery(createMember());
      },
    },
  }));

  await assert.rejects(
    service.checkInMember(ownerId, { memberId }),
    { statusCode: 409 }
  );
  await assert.rejects(
    service.checkInMember(ownerId, {
      memberId,
      gymId: foreignGymId.toString(),
    }),
    { statusCode: 404 }
  );
  assert.equal(userLookup, false);
});

test("concurrent duplicate check-ins rely on the unique index and return a conflict", async () => {
  let inserted = false;
  const service = createAttendanceService(createBaseModels({
    AttendanceModel: {
      async create(fields) {
        await Promise.resolve();

        if (inserted) {
          const error = new Error("duplicate index");
          error.code = 11000;
          throw error;
        }

        inserted = true;
        return createAttendance({ ...fields });
      },
    },
    now: () => fixedNow,
  }));

  const results = await Promise.allSettled([
    service.checkInMember(ownerId, { memberId }),
    service.checkInMember(ownerId, { memberId }),
  ]);
  const fulfilled = results.filter((result) => result.status === "fulfilled");
  const rejected = results.filter((result) => result.status === "rejected");

  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.statusCode, 409);

  const uniqueIndex = Attendance.schema.indexes().find(
    ([keys, options]) =>
      keys.user === 1
      && keys.gym === 1
      && keys.attendanceDate === 1
      && options.unique === true
  );
  assert.ok(uniqueIndex);
});

test("attendance summary scopes aggregate to UTC day boundaries and fills empty days", async () => {
  let aggregatePipeline;
  const service = createAttendanceService(createBaseModels({
    AttendanceModel: {
      async aggregate(pipeline) {
        aggregatePipeline = pipeline;
        return [{
          _id: new Date("2026-04-02T00:00:00.000Z"),
          total: 3,
          checkedOut: 2,
          currentlyCheckedIn: 1,
        }];
      },
    },
  }));
  const summary = await service.getAttendanceSummary(ownerId, {
    startDate: new Date("2026-04-01T00:00:00.000Z"),
    endDate: new Date("2026-04-03T00:00:00.000Z"),
  });

  assert.deepEqual(aggregatePipeline[0].$match, {
    gym: { $in: [ownedGymId] },
    attendanceDate: {
      $gte: new Date("2026-04-01T00:00:00.000Z"),
      $lt: new Date("2026-04-04T00:00:00.000Z"),
    },
  });
  assert.deepEqual(summary, {
    startDate: "2026-04-01",
    endDate: "2026-04-03",
    total: 3,
    checkedOut: 2,
    currentlyCheckedIn: 1,
    daily: [
      {
        date: "2026-04-01",
        total: 0,
        checkedOut: 0,
        currentlyCheckedIn: 0,
      },
      {
        date: "2026-04-02",
        total: 3,
        checkedOut: 2,
        currentlyCheckedIn: 1,
      },
      {
        date: "2026-04-03",
        total: 0,
        checkedOut: 0,
        currentlyCheckedIn: 0,
      },
    ],
  });
});

test("checkout is an atomic owner-scoped update and rejects repeat checkout", async () => {
  let updateFilter;
  let updateData;
  let updateOptions;
  const checkedOutAttendance = createAttendance({
    checkOut: new Date("2026-04-05T12:30:01.000Z"),
  });
  const service = createAttendanceService(createBaseModels({
    AttendanceModel: {
      findOneAndUpdate(filter, update, options) {
        updateFilter = filter;
        updateData = update;
        updateOptions = options;
        return createQuery(checkedOutAttendance);
      },
    },
    UserModel: {
      findOne: () => createQuery(createMember()),
    },
    now: () => new Date("2026-04-05T12:30:01.000Z"),
  }));
  const result = await service.checkOutAttendance(
    ownerId,
    attendanceId.toString()
  );

  assert.deepEqual(updateFilter.gym, { $in: [ownedGymId] });
  assert.deepEqual(updateFilter._id, attendanceId.toString());
  assert.deepEqual(updateFilter.checkIn, {
    $lt: new Date("2026-04-05T12:30:01.000Z"),
  });
  assert.deepEqual(updateFilter.$or, [
    { checkOut: { $exists: false } },
    { checkOut: null },
  ]);
  assert.deepEqual(updateData, {
    $set: { checkOut: new Date("2026-04-05T12:30:01.000Z") },
  });
  assert.deepEqual(updateOptions, { returnDocument: "after" });
  assert.equal(result.attendance.checkOut.toISOString(), "2026-04-05T12:30:01.000Z");

  const repeatedService = createAttendanceService(createBaseModels({
    AttendanceModel: {
      findOneAndUpdate: () => createQuery(null),
      findOne: () => createQuery(checkedOutAttendance),
    },
    now: () => new Date("2026-04-05T12:30:02.000Z"),
  }));
  await assert.rejects(
    repeatedService.checkOutAttendance(ownerId, attendanceId.toString()),
    { statusCode: 409 }
  );
});

test("checkout cannot access records outside the owner's gyms", async () => {
  let updateFilter;
  let detailFilter;
  const service = createAttendanceService(createBaseModels({
    AttendanceModel: {
      findOneAndUpdate(filter) {
        updateFilter = filter;
        return createQuery(null);
      },
      findOne(filter) {
        detailFilter = filter;
        return createQuery(null);
      },
    },
    now: () => fixedNow,
  }));

  await assert.rejects(
    service.checkOutAttendance(ownerId, attendanceId.toString()),
    { statusCode: 404 }
  );
  assert.deepEqual(updateFilter.gym, { $in: [ownedGymId] });
  assert.deepEqual(detailFilter.gym, { $in: [ownedGymId] });
});

test("attendance routes are owner-only, no-store, CSRF protected for writes, and registered", () => {
  assert.equal(
    attendanceRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  const routeMethods = attendanceRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      method: Object.keys(layer.route.methods)[0],
      handlers: layer.route.stack.map((routeLayer) => routeLayer.handle.name),
    }));

  assert.deepEqual(
    routeMethods
      .map(({ method, path }) => `${method} ${path}`)
      .sort(),
    [
      "get /",
      "get /gyms",
      "get /:attendanceId",
      "get /summary",
      "patch /:attendanceId/check-out",
      "post /check-in",
    ].sort()
  );
  for (const route of routeMethods.filter(({ method }) =>
    ["patch", "post"].includes(method)
  )) {
    assert.equal(route.handlers.includes("requireCsrfToken"), true);
  }
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === attendanceRoutes),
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
