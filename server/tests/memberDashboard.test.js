import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import {
  authorizeRoles,
  createProtectedRoute,
  requireVerifiedEmail,
} from "../middleware/auth.middleware.js";
import memberRoutes from "../routes/v1/member.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createMemberDashboardService } from "../services/memberDashboard.service.js";
import {
  parseMemberOverviewQuery,
  parseMemberAttendanceQuery,
  parseMemberNotificationsQuery,
  parseMemberPaymentsQuery,
} from "../validators/memberDashboard.validator.js";

const memberId = new mongoose.Types.ObjectId();
const otherMemberId = new mongoose.Types.ObjectId();
const gymId = new mongoose.Types.ObjectId();
const membershipId = new mongoose.Types.ObjectId();
const oldMembershipId = new mongoose.Types.ObjectId();
const planId = new mongoose.Types.ObjectId();
const paymentId = new mongoose.Types.ObjectId();
const invoiceId = new mongoose.Types.ObjectId();
const attendanceId = new mongoose.Types.ObjectId();
const notificationId = new mongoose.Types.ObjectId();
const now = new Date("2026-12-12T08:30:00.000Z");
const startDate = new Date("2026-12-01T00:00:00.000Z");
const endDate = new Date("2026-12-12T00:00:00.000Z");

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
    return this;
  },
  sort(order) {
    handlers.sort?.(order);
    return this;
  },
  skip(count) {
    handlers.skip?.(count);
    return this;
  },
  limit(count) {
    handlers.limit?.(count);
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

const createModels = (overrides = {}) => ({
  UserModel: {
    findById: () => createQuery(null),
  },
  MembershipModel: {
    findOne: () => createQuery(null),
    find: () => createQuery([]),
  },
  MembershipPlanModel: {
    find: () => createQuery([]),
  },
  PaymentModel: {
    countDocuments: async () => 0,
    find: () => createQuery([]),
  },
  InvoiceModel: {
    find: () => createQuery([]),
  },
  AttendanceModel: {
    countDocuments: async () => 0,
    find: () => createQuery([]),
  },
  GymModel: {
    find: () => createQuery([]),
  },
  NotificationModel: {
    countDocuments: async () => 0,
    find: () => createQuery([]),
  },
  now: () => now,
  ...overrides,
});

test("member list query validators enforce bounded pagination and strict parameters", () => {
  assert.deepEqual(
    parseMemberPaymentsQuery({ page: "3", limit: "25" }),
    { page: 3, limit: 25 }
  );
  assert.deepEqual(
    parseMemberNotificationsQuery({}),
    { page: 1, limit: 20 }
  );
  assert.deepEqual(parseMemberOverviewQuery({}), {});
  assert.throws(
    () => parseMemberOverviewQuery({ userId: otherMemberId.toString() }),
    { statusCode: 400 }
  );
  assert.deepEqual(
    parseMemberAttendanceQuery({
      page: "2",
      limit: "10",
      startDate: "2026-12-01",
      endDate: "2026-12-12",
    }),
    {
      page: 2,
      limit: 10,
      startDate,
      endDate,
    }
  );

  for (const invalid of [
    { page: "0" },
    { page: "1.5" },
    { limit: "101" },
    { limit: "0" },
    { userId: otherMemberId.toString() },
    { memberId: otherMemberId.toString() },
  ]) {
    assert.throws(() => parseMemberPaymentsQuery(invalid), {
      statusCode: 400,
    });
    assert.throws(() => parseMemberNotificationsQuery(invalid), {
      statusCode: 400,
    });
  }
});

test("member attendance query validates UTC date ranges and rejects client member IDs", () => {
  assert.throws(
    () => parseMemberAttendanceQuery({ startDate: "2026-12-01" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberAttendanceQuery({
      startDate: "2026-02-30",
      endDate: "2026-03-01",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberAttendanceQuery({
      startDate: "2026-12-13",
      endDate: "2026-12-12",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberAttendanceQuery({
      startDate: "2025-01-01",
      endDate: "2026-01-02",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberAttendanceQuery({
      userId: otherMemberId.toString(),
    }),
    { statusCode: 400 }
  );
});

test("member overview scopes profile, memberships, and notifications to the session identity", async () => {
  const member = {
    _id: memberId,
    name: "Member One",
    email: "member@example.test",
    phone: "555-0101",
    profileImage: "https://example.test/member.jpg",
    password: "must-not-serialize",
    tokenVersion: 9,
    emailVerificationTokenHash: "must-not-serialize",
  };
  const currentMembership = {
    _id: membershipId,
    user: memberId,
    gym: gymId,
    membershipPlan: planId,
    startDate: new Date("2026-12-01T00:00:00.000Z"),
    endDate: new Date("2027-01-01T00:00:00.000Z"),
    status: "active",
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    razorpayPaymentId: "must-not-serialize",
  };
  const previousMembership = {
    _id: oldMembershipId,
    user: memberId,
    gym: gymId,
    membershipPlan: planId,
    startDate: new Date("2025-12-01T00:00:00.000Z"),
    endDate: new Date("2026-01-01T00:00:00.000Z"),
    status: "expired",
    createdAt: new Date("2025-12-01T00:00:00.000Z"),
  };
  const notification = {
    _id: notificationId,
    title: "Membership reminder",
    message: "Your membership is active.",
    type: "membership",
    isRead: false,
    createdAt: now,
    internalSecret: "must-not-serialize",
  };
  let profileId;
  let profileProjection;
  let activeMembershipFilter;
  let historyFilter;
  let notificationFilters = [];
  let planFilter;
  let notificationProjection;
  const service = createMemberDashboardService(createModels({
    UserModel: {
      findById(id) {
        profileId = id;
        return createQuery(member, {
          select: (projection) => { profileProjection = projection; },
        });
      },
    },
    MembershipModel: {
      findOne(filter) {
        activeMembershipFilter = filter;
        return createQuery(currentMembership);
      },
      find(filter) {
        historyFilter = filter;
        return createQuery([currentMembership, previousMembership]);
      },
    },
    MembershipPlanModel: {
      find(filter) {
        planFilter = filter;
        return createQuery([{
          _id: planId,
          gym: gymId,
          name: "Annual",
          duration: 365,
          price: 250,
          providerSecret: "must-not-serialize",
        }]);
      },
    },
    NotificationModel: {
      countDocuments(filter) {
        notificationFilters.push(filter);
        return Promise.resolve(3);
      },
      find(filter) {
        notificationFilters.push(filter);
        return createQuery([notification], {
          select: (projection) => { notificationProjection = projection; },
        });
      },
    },
  }));
  const result = await service.getOverview(memberId);

  assert.equal(profileId, memberId);
  assert.equal(profileProjection, "name email phone profileImage");
  assert.deepEqual(activeMembershipFilter.user, memberId);
  assert.deepEqual(historyFilter, { user: memberId });
  assert.equal(notificationFilters.length, 2);
  assert.deepEqual(notificationFilters[0], {
    user: memberId,
    isRead: false,
  });
  assert.deepEqual(notificationFilters[1], { user: memberId });
  assert.equal(notificationProjection, "_id title message type isRead createdAt");
  assert.deepEqual(planFilter, {
    $or: [
      { _id: planId, gym: gymId },
    ],
  });
  assert.deepEqual(result.profile, {
    id: memberId.toString(),
    name: "Member One",
    email: "member@example.test",
    phone: "555-0101",
    profileImage: "https://example.test/member.jpg",
  });
  assert.equal(result.membership.current.status, "active");
  assert.equal(result.membership.current.plan.name, "Annual");
  assert.equal(result.membership.current.expiresInDays, 20);
  assert.equal(result.membership.previous.length, 1);
  assert.equal(result.membership.previous[0].status, "expired");
  assert.deepEqual(result.notifications, {
    unreadCount: 3,
    recent: [{
      id: notificationId.toString(),
      title: "Membership reminder",
      message: "Your membership is active.",
      type: "membership",
      isRead: false,
      createdAt: now,
    }],
  });
  assert.deepEqual(
    JSON.stringify(result).includes("must-not-serialize"),
    false
  );
});

test("member payment history is paginated, member-scoped, and exposes only safe invoice data", async () => {
  let countFilter;
  let paymentFilter;
  let paymentProjection;
  let paymentSort;
  let paymentSkip;
  let paymentLimit;
  let invoiceFilter;
  let invoiceProjection;
  const payment = {
    _id: paymentId,
    user: memberId,
    membership: membershipId,
    amount: 1250,
    currency: "INR",
    status: "completed",
    createdAt: now,
    updatedAt: now,
    razorpayOrderId: "must-not-serialize",
    razorpayPaymentId: "must-not-serialize",
    paymentSignature: "must-not-serialize",
    idempotencyKey: "must-not-serialize",
  };
  const invoice = {
    _id: invoiceId,
    user: memberId,
    payment: paymentId,
    invoiceNumber: "INV-001",
    amount: 1000,
    tax: 250,
    total: 1250,
    issuedAt: now,
    providerCredentials: "must-not-serialize",
  };
  const service = createMemberDashboardService(createModels({
    PaymentModel: {
      countDocuments(filter) {
        countFilter = filter;
        return Promise.resolve(25);
      },
      find(filter) {
        paymentFilter = filter;
        return createQuery([payment], {
          select: (projection) => { paymentProjection = projection; },
          sort: (sort) => { paymentSort = sort; },
          skip: (skip) => { paymentSkip = skip; },
          limit: (limit) => { paymentLimit = limit; },
        });
      },
    },
    InvoiceModel: {
      find(filter) {
        invoiceFilter = filter;
        return createQuery([invoice], {
          select: (projection) => { invoiceProjection = projection; },
        });
      },
    },
  }));
  const result = await service.listPayments(memberId, { page: 2, limit: 10 });

  assert.deepEqual(countFilter, { user: memberId });
  assert.deepEqual(paymentFilter, { user: memberId });
  assert.equal(paymentProjection, "_id user membership amount currency status createdAt updatedAt");
  assert.deepEqual(paymentSort, { createdAt: -1, _id: -1 });
  assert.equal(paymentSkip, 10);
  assert.equal(paymentLimit, 10);
  assert.deepEqual(invoiceFilter, {
    user: memberId,
    payment: { $in: [paymentId] },
  });
  assert.equal(invoiceProjection, "user payment invoiceNumber amount tax total issuedAt");
  assert.deepEqual(result, {
    payments: [{
      id: paymentId.toString(),
      membershipId: membershipId.toString(),
      amount: 1250,
      currency: "INR",
      status: "completed",
      createdAt: now,
      updatedAt: now,
      invoice: {
        invoiceNumber: "INV-001",
        amount: 1000,
        tax: 250,
        total: 1250,
        issuedAt: now,
      },
    }],
    pagination: {
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    },
  });
  assert.equal(JSON.stringify(result).includes("must-not-serialize"), false);
});

test("member attendance history applies UTC inclusive date bounds and member pagination", async () => {
  let countFilter;
  let attendanceFilter;
  let attendanceProjection;
  let attendanceSort;
  let attendanceSkip;
  let attendanceLimit;
  let gymFilter;
  const attendance = {
    _id: attendanceId,
    user: memberId,
    gym: gymId,
    checkIn: now,
    checkOut: null,
    attendanceDate: new Date("2026-12-12T00:00:00.000Z"),
    method: "QR",
    createdAt: now,
    providerSecret: "must-not-serialize",
  };
  const service = createMemberDashboardService(createModels({
    AttendanceModel: {
      countDocuments(filter) {
        countFilter = filter;
        return Promise.resolve(1);
      },
      find(filter) {
        attendanceFilter = filter;
        return createQuery([attendance], {
          select: (projection) => { attendanceProjection = projection; },
          sort: (sort) => { attendanceSort = sort; },
          skip: (skip) => { attendanceSkip = skip; },
          limit: (limit) => { attendanceLimit = limit; },
        });
      },
    },
    GymModel: {
      find(filter) {
        gymFilter = filter;
        return createQuery([{ _id: gymId, name: "North Gym", owner: otherMemberId }]);
      },
    },
  }));
  const result = await service.listAttendance(memberId, {
    page: 2,
    limit: 10,
    startDate,
    endDate,
  });

  assert.deepEqual(countFilter, {
    user: memberId,
    attendanceDate: {
      $gte: startDate,
      $lt: new Date("2026-12-13T00:00:00.000Z"),
    },
  });
  assert.deepEqual(attendanceFilter, countFilter);
  assert.equal(attendanceProjection, "_id user gym checkIn checkOut attendanceDate method createdAt");
  assert.deepEqual(attendanceSort, {
    attendanceDate: -1,
    checkIn: -1,
    _id: -1,
  });
  assert.equal(attendanceSkip, 10);
  assert.equal(attendanceLimit, 10);
  assert.deepEqual(gymFilter, { _id: { $in: [gymId] } });
  assert.deepEqual(result.attendance[0], {
    id: attendanceId.toString(),
    gymId: gymId.toString(),
    gymName: "North Gym",
    checkIn: now,
    checkOut: null,
    attendanceDate: new Date("2026-12-12T00:00:00.000Z"),
    method: "QR",
    createdAt: now,
  });
  assert.deepEqual(result.dateRange, {
    startDate: "2026-12-01",
    endDate: "2026-12-12",
    timeZone: "UTC",
    endInclusive: true,
  });
  assert.equal(JSON.stringify(result).includes("providerSecret"), false);
});

test("member dashboard returns empty records safely and uses only authenticated identity", async () => {
  let profileId;
  let paymentFilter;
  let attendanceFilter;
  const notificationFilters = [];
  const service = createMemberDashboardService(createModels({
    UserModel: {
      findById(id) {
        profileId = id;
        return createQuery({
          _id: memberId,
          name: "Member One",
          email: "member@example.test",
        });
      },
    },
    PaymentModel: {
      countDocuments: async (filter) => {
        paymentFilter = filter;
        return 0;
      },
      find: (filter) => {
        assert.deepEqual(filter, paymentFilter);
        return createQuery([]);
      },
    },
    AttendanceModel: {
      countDocuments: async (filter) => {
        attendanceFilter = filter;
        return 0;
      },
      find: (filter) => {
        assert.deepEqual(filter, attendanceFilter);
        return createQuery([]);
      },
    },
    NotificationModel: {
      countDocuments: async (filter) => {
        notificationFilters.push(filter);
        return 0;
      },
      find: (filter) => {
        notificationFilters.push(filter);
        return createQuery([]);
      },
    },
  }));
  const overview = await service.getOverview(memberId);
  const payments = await service.listPayments(memberId, { page: 1, limit: 20 });
  const attendance = await service.listAttendance(memberId, {
    page: 1,
    limit: 20,
  });
  const notifications = await service.listNotifications(memberId, {
    page: 1,
    limit: 20,
  });

  assert.equal(profileId, memberId);
  assert.deepEqual(paymentFilter, { user: memberId });
  assert.deepEqual(attendanceFilter, { user: memberId });
  assert.deepEqual(notificationFilters, [
    { user: memberId, isRead: false },
    { user: memberId },
    { user: memberId },
    { user: memberId, isRead: false },
    { user: memberId },
  ]);
  assert.equal(overview.membership.current, null);
  assert.deepEqual(overview.membership.previous, []);
  assert.deepEqual(overview.notifications, { unreadCount: 0, recent: [] });
  assert.deepEqual(payments.payments, []);
  assert.equal(payments.pagination.total, 0);
  assert.deepEqual(attendance.attendance, []);
  assert.equal(attendance.pagination.total, 0);
  assert.deepEqual(notifications.notifications, []);
  assert.equal(notifications.unreadCount, 0);
});

test("member dashboard and profile routes are user-only, no-store, and registered", () => {
  assert.equal(
    memberRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );
  const registeredPaths = memberRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => layer.route.path);

  assert.deepEqual(registeredPaths, [
    "/overview",
    "/profile",
    "/profile",
    "/change-password",
    "/payments",
    "/attendance",
    "/notifications",
    "/notifications/read-all",
    "/notifications/:notificationId/read",
  ]);
  assert.deepEqual(
    memberRoutes.stack
      .filter((layer) => layer.route)
      .map((layer) => Object.keys(layer.route.methods).find(
        (method) => layer.route.methods[method]
      )),
    [
      "get",
      "get",
      "patch",
      "patch",
      "get",
      "get",
      "get",
      "patch",
      "patch",
    ]
  );
  assert.equal(
    memberRoutes.stack
      .filter((layer) => layer.route && layer.route.methods.patch)
      .length,
    4
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === memberRoutes),
    true
  );

  let memberError;
  authorizeRoles("user")(
    { user: { role: "owner" } },
    {},
    (error) => { memberError = error; }
  );
  assert.equal(memberError.statusCode, 403);

  let unauthenticatedError;
  authorizeRoles("user")(
    {},
    {},
    (error) => { unauthenticatedError = error; }
  );
  assert.equal(unauthenticatedError.statusCode, 401);

  const memberGuard = createProtectedRoute("user");
  assert.equal(memberGuard[2], requireVerifiedEmail);
  assert.equal(
    createProtectedRoute("owner").includes(requireVerifiedEmail),
    false
  );
});

test("email verification guard blocks unverified members but preserves owners", () => {
  const runGuard = (user) => {
    let receivedError;
    requireVerifiedEmail(
      { user },
      {},
      (error) => { receivedError = error; }
    );
    return receivedError;
  };

  const unverifiedMemberError = runGuard({
    role: "user",
    isEmailVerified: false,
  });
  assert.equal(unverifiedMemberError.statusCode, 403);
  assert.equal(
    unverifiedMemberError.message,
    "Email verification is required to access this resource."
  );
  assert.equal(
    runGuard({ role: "user", isEmailVerified: true }),
    undefined
  );
  assert.equal(
    runGuard({ role: "owner", isEmailVerified: false }),
    undefined
  );
});
