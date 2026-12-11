import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import {
  buildMemberListPipeline,
  createMembersService,
  serializeMember,
} from "../services/members.service.js";
import {
  parseMemberId,
  parseMemberListQuery,
  parseMemberProfileUpdate,
} from "../validators/member.validator.js";
import membersRoutes from "../routes/v1/members.routes.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const foreignGymId = new mongoose.Types.ObjectId();
const memberId = new mongoose.Types.ObjectId();
const userCollection = "users";
const membershipPlanCollection = "membershipplans";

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
  AttendanceModel: {
    find: () => createQuery([]),
  },
  GymModel: {
    find: () => createQuery([{ _id: ownedGymId }]),
  },
  MembershipModel: {
    aggregate: async () => [],
    distinct: async () => [ownedGymId],
    find: () => createQuery([]),
  },
  MembershipPlanModel: {
    collection: { name: membershipPlanCollection },
    find: () => createQuery([]),
  },
  PaymentModel: {
    find: () => createQuery([]),
  },
  UserModel: {
    collection: { name: userCollection },
    findOne: () => createQuery(null),
    findOneAndUpdate: () => createQuery(null),
  },
  ...overrides,
});

const findStage = (pipeline, predicate) =>
  pipeline.find(predicate);

test("owner authorization permits owners and denies users", () => {
  const runAuthorization = (role) => {
    let receivedError;
    authorizeRoles("owner")(
      { user: { role } },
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
});

test("member list parsing bounds pagination and accepts supported filters", () => {
  assert.deepEqual(
    parseMemberListQuery({
      page: "3",
      limit: "25",
      search: "  Ana  ",
      membershipStatus: "ACTIVE",
      accountStatus: "inactive",
      membershipPlanId: memberId.toString(),
    }),
    {
      page: 3,
      limit: 25,
      search: "Ana",
      membershipStatus: "active",
      accountStatus: "inactive",
      membershipPlanId: memberId.toString(),
    }
  );

  assert.throws(
    () => parseMemberListQuery({ page: "0" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberListQuery({ limit: "101" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberListQuery({ search: "x".repeat(101) }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberListQuery({ gymId: foreignGymId.toString() }),
    { statusCode: 400 }
  );
});

test("member ID and update validators reject invalid IDs and privileged fields", () => {
  assert.equal(parseMemberId(memberId.toString()), memberId.toString());
  assert.throws(() => parseMemberId("not-an-id"), { statusCode: 400 });
  assert.throws(
    () => parseMemberListQuery({ membershipPlanId: "not-an-id" }),
    { statusCode: 400 }
  );

  assert.deepEqual(
    parseMemberProfileUpdate({ name: "  Member Name ", phone: null }),
    { name: "Member Name", phone: null }
  );
  assert.throws(
    () => parseMemberProfileUpdate({
      name: "Member Name",
      role: "owner",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberProfileUpdate({ gym: foreignGymId.toString() }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseMemberProfileUpdate({ isActive: false }),
    { statusCode: 400 }
  );
});

test("list aggregation scopes memberships to gyms owned by the authenticated owner", async () => {
  let ownerFilter;
  let pipeline;
  const models = createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId }]);
      },
    },
    MembershipModel: {
      async aggregate(value) {
        pipeline = value;
        return [{
          metadata: [{ total: 1 }],
          members: [{ member: { id: memberId.toString() } }],
        }];
      },
    },
  });
  const service = createMembersService(models);
  const filters = parseMemberListQuery({
    page: "3",
    limit: "25",
    search: "Ana.*",
    membershipStatus: "active",
  });

  const result = await service.listMembers(ownerId, filters);

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.deepEqual(pipeline[0].$match.gym.$in, [ownedGymId]);
  assert.equal(
    findStage(
      pipeline,
      (stage) => stage.$match?.["membership.status"] === "active"
    ).$match["membership.status"],
    "active"
  );
  assert.equal(pipeline.at(-1).$facet.members[1].$skip, 50);
  assert.equal(pipeline.at(-1).$facet.members[2].$limit, 25);
  assert.deepEqual(result.pagination, {
    page: 3,
    limit: 25,
    total: 1,
    totalPages: 1,
  });
  assert.equal(result.members.length, 1);
});

test("search is escaped and only searches member name, email and phone", () => {
  const pipeline = buildMemberListPipeline({
    gymIds: [ownedGymId],
    filters: {
      page: 1,
      limit: 20,
      search: "Ana.*",
      membershipStatus: undefined,
      accountStatus: undefined,
      membershipPlanId: undefined,
    },
    skip: 0,
    limit: 20,
    userCollection,
    membershipPlanCollection,
  });
  const userLookup = findStage(
    pipeline,
    (stage) => stage.$lookup?.from === userCollection
  ).$lookup;
  const userMatch = userLookup.pipeline[0].$match;

  assert.deepEqual(userMatch.$or, [
    { name: { $regex: "Ana\\.\\*", $options: "i" } },
    { email: { $regex: "Ana\\.\\*", $options: "i" } },
    { phone: { $regex: "Ana\\.\\*", $options: "i" } },
  ]);
  assert.equal(userMatch.role, "user");
});

test("member details and related histories are limited to owned gyms and omit secrets", async () => {
  const membership = {
    _id: new mongoose.Types.ObjectId(),
    membershipPlan: new mongoose.Types.ObjectId(),
    gym: ownedGymId,
    startDate: new Date("2026-01-01T00:00:00.000Z"),
    endDate: new Date("2026-06-30T00:00:00.000Z"),
    status: "active",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
  const secretUser = {
    _id: memberId,
    name: "Test Member",
    email: "member@example.test",
    phone: "5550100",
    isActive: true,
    isEmailVerified: true,
    password: "must-not-escape",
    passwordResetTokenHash: "must-not-escape",
    emailVerificationTokenHash: "must-not-escape",
    tokenVersion: 17,
  };
  const secretPayment = {
    _id: new mongoose.Types.ObjectId(),
    membership: membership._id,
    amount: 999,
    currency: "INR",
    status: "completed",
    createdAt: new Date("2026-01-02T00:00:00.000Z"),
    razorpayOrderId: "must-not-escape",
  };
  let membershipScope;
  let planScope;
  let paymentScope;
  let attendanceScope;
  const models = createBaseModels({
    GymModel: {
      find: () => createQuery([{ _id: ownedGymId }]),
    },
    MembershipModel: {
      find(filter) {
        membershipScope = filter;
        return createQuery([membership]);
      },
    },
    MembershipPlanModel: {
      collection: { name: membershipPlanCollection },
      find(filter) {
        planScope = filter;
        return createQuery([{
          _id: membership.membershipPlan,
          name: "Monthly",
          duration: 30,
          price: 999,
          features: ["Open gym"],
          isActive: true,
        }]);
      },
    },
    PaymentModel: {
      find(filter) {
        paymentScope = filter;
        return createQuery([secretPayment]);
      },
    },
    AttendanceModel: {
      find(filter) {
        attendanceScope = filter;
        return createQuery([{
          _id: new mongoose.Types.ObjectId(),
          checkIn: new Date("2026-01-02T08:00:00.000Z"),
          checkOut: null,
          attendanceDate: new Date("2026-01-02T00:00:00.000Z"),
          method: "manual",
          secret: "must-not-escape",
        }]);
      },
    },
    UserModel: {
      collection: { name: userCollection },
      findOne: () => createQuery(secretUser),
    },
  });

  const details = await createMembersService(models)
    .getMemberDetails(ownerId, memberId.toString());

  assert.deepEqual(membershipScope.gym.$in, [ownedGymId]);
  assert.deepEqual(planScope.gym.$in, [ownedGymId]);
  assert.deepEqual(paymentScope.membership.$in, [membership._id]);
  assert.deepEqual(attendanceScope.gym.$in, [ownedGymId]);
  assert.equal(details.member.name, "Test Member");
  assert.equal(details.memberships[0].plan.name, "Monthly");
  assert.equal(details.paymentHistory[0].planName, "Monthly");
  assert.equal(details.attendanceHistory.length, 1);
  assert.equal(JSON.stringify(details).includes("must-not-escape"), false);
  assert.equal(
    Object.hasOwn(details.member, "passwordResetTokenHash"),
    false
  );
});

test("a member with no membership in the owner's gyms is not found", async () => {
  let membershipScope;
  const models = createBaseModels({
    GymModel: {
      find: () => createQuery([{ _id: ownedGymId }]),
    },
    MembershipModel: {
      find(filter) {
        membershipScope = filter;
        return createQuery([]);
      },
    },
  });

  await assert.rejects(
    createMembersService(models).getMemberDetails(
      ownerId,
      memberId.toString()
    ),
    { statusCode: 404 }
  );
  assert.deepEqual(membershipScope.gym.$in, [ownedGymId]);
});

test("a member outside the owner's gyms cannot be updated", async () => {
  let membershipQuery;
  let userUpdateCalled = false;
  const models = createBaseModels({
    GymModel: {
      find: () => createQuery([{ _id: ownedGymId }]),
    },
    MembershipModel: {
      async distinct(field, filter) {
        membershipQuery = { field, filter };
        return [foreignGymId];
      },
    },
    UserModel: {
      collection: { name: userCollection },
      findOneAndUpdate() {
        userUpdateCalled = true;
        return createQuery(null);
      },
    },
  });

  await assert.rejects(
    createMembersService(models).updateMember(
      ownerId,
      memberId.toString(),
      { name: "Updated Member" }
    ),
    { statusCode: 404 }
  );
  assert.deepEqual(membershipQuery, {
    field: "gym",
    filter: { user: memberId.toString() },
  });
  assert.equal(userUpdateCalled, false);
});

test("profile updates reject members associated with multiple gyms", async () => {
  let userUpdateCalled = false;
  const models = createBaseModels({
    GymModel: {
    find: () => createQuery([{ _id: ownedGymId }]),
    },
    MembershipModel: {
    distinct: async () => [ownedGymId, foreignGymId],
    },
    UserModel: {
    collection: { name: userCollection },
    findOneAndUpdate() {
      userUpdateCalled = true;
      return createQuery(null);
    },
    },
  });

  await assert.rejects(
    createMembersService(models).updateMember(
    ownerId,
    memberId.toString(),
    { name: "Updated Member" }
    ),
    (error) => {
    assert.equal(error.statusCode, 409);
    assert.match(error.message, /associated with multiple gyms/i);
    assert.equal(error.errors[0].field, "memberId");
    return true;
    }
  );
  assert.equal(userUpdateCalled, false);
});

test("profile updates are allowed for a member associated only with an owned gym", async () => {
  let userFilter;
  let userUpdate;
  const models = createBaseModels({
    GymModel: {
      find: () => createQuery([{ _id: ownedGymId }]),
    },
    MembershipModel: {
      distinct: async () => [ownedGymId],
    },
    UserModel: {
      collection: { name: userCollection },
      findOneAndUpdate(filter, update) {
        userFilter = filter;
        userUpdate = update;
        return createQuery({
          _id: memberId,
          name: "Updated Member",
          email: "member@example.test",
          isActive: true,
        });
      },
    },
  });

  const updatedMember = await createMembersService(models)
    .updateMember(ownerId, memberId.toString(), { name: "Updated Member" });

  assert.deepEqual(userFilter, { _id: memberId.toString(), role: "user" });
  assert.deepEqual(userUpdate, { $set: { name: "Updated Member" } });
  assert.equal(updatedMember.name, "Updated Member");
});

test("owners have no member account-deactivation route or service mutation", () => {
  const routes = membersRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: Object.keys(layer.route.methods),
    }));

  assert.equal(
    routes.some(
      (route) =>
        route.path === "/:memberId/status" &&
        route.methods.includes("patch")
    ),
    false
  );
  assert.equal(
    routes.some(
      (route) =>
        route.path === "/:memberId" &&
        route.methods.includes("get")
    ),
    true
  );
  assert.equal(
    routes.some(
      (route) =>
        route.path === "/:memberId" &&
        route.methods.includes("patch")
    ),
    true
  );
  assert.equal(
    Object.hasOwn(createMembersService(), "updateMemberStatus"),
    false
  );
});

test("safe member serialization never returns authentication secrets", () => {
  const member = serializeMember({
    _id: memberId,
    name: "Test Member",
    email: "member@example.test",
    role: "user",
    password: "must-not-escape",
    passwordResetTokenHash: "must-not-escape",
    emailVerificationTokenHash: "must-not-escape",
    tokenVersion: 17,
  });

  assert.deepEqual(Object.keys(member), [
    "id",
    "name",
    "email",
    "phone",
    "profileImage",
    "isActive",
    "emailVerified",
    "createdAt",
    "updatedAt",
  ]);
  assert.equal(JSON.stringify(member).includes("must-not-escape"), false);
});
