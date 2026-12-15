import assert from "node:assert/strict";
import test from "node:test";
import memberRoutes from "../routes/v1/member.routes.js";
import authRoutes from "../routes/v1/auth.routes.js";
import {
  createMemberProfileController,
} from "../controllers/memberProfile.controller.js";
import {
  parseMemberPasswordChangeBody,
  parseMemberProfileBody,
} from "../validators/memberProfile.validator.js";
import {
  createMemberProfileService,
} from "../services/memberProfile.service.js";
import {
  changePassword,
} from "../controllers/auth.controller.js";
import {
  requireCsrfToken,
} from "../middleware/csrf.middleware.js";
import { requireVerifiedEmail } from "../middleware/auth.middleware.js";
import User from "../models/User.js";
import {
  comparePassword,
  hashPassword,
} from "../utils/password.js";

const memberId = "507f1f77bcf86cd799439011";
const otherMemberId = "507f1f77bcf86cd799439012";

const getRoute = (path, method) => {
  const layer = memberRoutes.stack.find(
    (item) => item.route?.path === path && item.route.methods[method]
  );

  assert.ok(layer, `Expected ${method.toUpperCase()} ${path} route.`);
  return layer.route;
};

const dispatchMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (error) => resolve(error ?? null));
  });

test("member profile routes require the user role, CSRF on mutations, and no-store", async () => {
  const profileGet = getRoute("/profile", "get");
  const profilePatch = getRoute("/profile", "patch");
  const passwordPatch = getRoute("/change-password", "patch");

  for (const route of [profileGet, profilePatch, passwordPatch]) {
    assert.equal(typeof route.stack[1].handle, "function");
    assert.equal(
      await dispatchMiddleware(route.stack[1].handle, { user: { role: "user" } }),
      null
    );
    assert.equal(
      (await dispatchMiddleware(
        route.stack[1].handle,
        { user: { role: "owner" } }
      )).statusCode,
      403
    );
    assert.equal(
      (await dispatchMiddleware(route.stack[1].handle, {})).statusCode,
      401
    );
  }

  for (const route of [profileGet, profilePatch, passwordPatch]) {
    assert.equal(
      route.stack.some((layer) => layer.handle === requireVerifiedEmail),
      true
    );
  }

  const authPasswordPatch = authRoutes.stack.find(
    (layer) => layer.route?.path === "/change-password"
  ).route;
  assert.equal(
    authPasswordPatch.stack.some((layer) => layer.handle === requireVerifiedEmail),
    true
  );
  for (const path of [
    "/logout",
    "/verify-email",
    "/resend-verification",
    "/forgot-password",
    "/reset-password",
  ]) {
    const route = authRoutes.stack.find((layer) => layer.route?.path === path).route;
    assert.equal(
      route.stack.some((layer) => layer.handle === requireVerifiedEmail),
      false
    );
  }

  assert.equal(
    profilePatch.stack.some((layer) => layer.handle === requireCsrfToken),
    true
  );
  assert.equal(
    passwordPatch.stack.some((layer) => layer.handle === requireCsrfToken),
    true
  );
  assert.equal(profileGet.stack.some((layer) => layer.handle === requireCsrfToken), false);
  assert.equal(memberRoutes.stack.length > 0, true);
  assert.equal(
    memberRoutes.stack[0].handle?.name === "noStoreMiddleware"
      || memberRoutes.stack[0].name === "noStoreMiddleware",
    true
  );
});

test("profile input is normalized and allows only editable fields", () => {
  assert.deepEqual(
    parseMemberProfileBody({
      name: "  Alex Member  ",
      phone: " +1 (415) 555-2671 ",
      profileImage: "https://cdn.example.test/member.png",
    }),
    {
      name: "Alex Member",
      phone: "+1 (415) 555-2671",
      profileImage: "https://cdn.example.test/member.png",
    }
  );
  assert.deepEqual(
    parseMemberProfileBody({ phone: "", profileImage: null }),
    { phone: null, profileImage: null }
  );
  assert.deepEqual(
    parseMemberProfileBody({ profileImage: "/uploads/member.webp" }),
    { profileImage: "/uploads/member.webp" }
  );
  assert.throws(
    () => parseMemberProfileBody({ profileImage: "/other/member.webp" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "profileImage"
  );
  assert.throws(
    () => parseMemberProfileBody({
      profileImage: "/uploads/../private.webp",
    }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "profileImage"
  );
  assert.throws(
    () => parseMemberProfileBody({ email: "attacker@example.test" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "email"
  );
  assert.throws(
    () => parseMemberProfileBody({ role: "owner" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "role"
  );
  assert.throws(
    () => parseMemberProfileBody({ userId: otherMemberId }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "userId"
  );
  assert.throws(
    () => parseMemberProfileBody({ name: "   " }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "name"
  );
  assert.throws(
    () => parseMemberProfileBody({ name: "x".repeat(101) }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "name"
  );
  assert.throws(
    () => parseMemberProfileBody({ phone: "123-ABC" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "phone"
  );
  assert.throws(
    () => parseMemberProfileBody({ phone: "123456" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "phone"
  );
  assert.throws(
    () => parseMemberProfileBody({ profileImage: "http://cdn.example.test/a.png" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "profileImage"
  );
  assert.throws(
    () => parseMemberProfileBody({ profileImage: "javascript:alert(1)" }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "profileImage"
  );
  assert.throws(
    () => parseMemberProfileBody({}),
    (error) => error.statusCode === 400
  );
});

test("password input rejects missing and protected fields without modifying values", () => {
  assert.deepEqual(
    parseMemberPasswordChangeBody({
      currentPassword: "CurrentPass1!",
      newPassword: "NewSecurePass2!",
    }),
    {
      currentPassword: "CurrentPass1!",
      newPassword: "NewSecurePass2!",
    }
  );
  assert.throws(
    () => parseMemberPasswordChangeBody({
      currentPassword: "CurrentPass1!",
      newPassword: "NewSecurePass2!",
      userId: otherMemberId,
    }),
    (error) => error.statusCode === 400
      && error.errors[0].field === "userId"
  );
  assert.throws(
    () => parseMemberPasswordChangeBody({
      currentPassword: "",
      newPassword: "NewSecurePass2!",
    }),
    (error) => error.statusCode === 400
  );
});

test("profile service scopes queries to the authenticated member and returns safe fields", async () => {
  const calls = [];
  const member = {
    _id: memberId,
    name: "Alex Member",
    email: "alex@example.test",
    phone: "+14155552671",
    profileImage: "https://cdn.example.test/profile.png",
    password: "private-hash",
    tokenVersion: 12,
    passwordResetTokenHash: "private-token-hash",
    role: "user",
  };
  const UserModel = {
    findOne(filter) {
      calls.push({ operation: "findOne", filter });
      return {
        select(projection) {
          calls.push({ projection });
          return { lean: async () => member };
        },
      };
    },
  };
  const service = createMemberProfileService({ UserModel });

  const result = await service.getProfile(memberId);

  assert.deepEqual(calls[0], {
    operation: "findOne",
    filter: { _id: memberId, role: "user" },
  });
  assert.equal(calls[1].projection, "_id name email phone profileImage");
  assert.deepEqual(result, {
    id: memberId,
    name: "Alex Member",
    email: "alex@example.test",
    phone: "+14155552671",
    profileImage: "https://cdn.example.test/profile.png",
  });
  assert.equal(JSON.stringify(result).includes("private"), false);
});

test("profile update writes only allowed fields and clears optional fields safely", async () => {
  const calls = [];
  const lookups = [];
  const cleanupCalls = [];
  const UserModel = {
    findOne(filter) {
      lookups.push(filter);
      return {
        select(projection) {
          lookups.push(projection);
          return {
            lean: async () => ({
              profileImage: "https://cdn.example.test/old-profile.webp",
            }),
          };
        },
      };
    },
    findOneAndUpdate(filter, update, options) {
      calls.push({ filter, update, options });
      return {
        select(projection) {
          calls.push({ projection });
          return {
            lean: async () => ({
              _id: memberId,
              name: "New Member Name",
              email: "member@example.test",
              phone: undefined,
              profileImage: undefined,
              role: "user",
              tokenVersion: 3,
              password: "must-not-be-returned",
            }),
          };
        },
      };
    },
  };
  const service = createMemberProfileService({
    UserModel,
    MediaService: {
      async cleanupReplacedImages(urls) {
        cleanupCalls.push(urls);
      },
    },
  });

  const result = await service.updateProfile(memberId, {
    name: "New Member Name",
    phone: null,
    profileImage: null,
  });

  assert.deepEqual(lookups, [
    { _id: memberId, role: "user" },
    "profileImage",
  ]);
  assert.deepEqual(calls[0], {
    filter: { _id: memberId, role: "user" },
    update: {
      $set: { name: "New Member Name" },
      $unset: { phone: 1, profileImage: 1 },
    },
    options: { returnDocument: "after", runValidators: true },
  });
  assert.equal(calls[1].projection, "_id name email phone profileImage");
  assert.deepEqual(cleanupCalls, [[
    "https://cdn.example.test/old-profile.webp",
  ]]);
  assert.deepEqual(result, {
    id: memberId,
    name: "New Member Name",
    email: "member@example.test",
    phone: null,
    profileImage: null,
  });
  assert.equal(JSON.stringify(result).includes("must-not-be-returned"), false);
});

test("profile controllers derive identity from the authenticated session", async () => {
  const calls = [];
  const profileService = {
    async getProfile(id) {
      calls.push({ operation: "get", id });
      return { id, name: "Alex Member" };
    },
    async updateProfile(id, input) {
      calls.push({ operation: "update", id, input });
      return { id, name: input.name };
    },
  };
  const controller = createMemberProfileController({ profileService });
  const makeResponse = () => ({
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  const profileResponse = makeResponse();
  await controller.getMemberProfile(
    {
      user: { id: memberId },
      params: { userId: otherMemberId },
      body: { userId: otherMemberId },
    },
    profileResponse,
    (error) => {
      throw error;
    }
  );
  const updateResponse = makeResponse();
  await controller.updateMemberProfile(
    {
      user: { id: memberId },
      params: { userId: otherMemberId },
      body: { userId: otherMemberId, role: "owner" },
      memberProfileInput: { name: "Updated Member" },
    },
    updateResponse,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(calls, [
    { operation: "get", id: memberId },
    {
      operation: "update",
      id: memberId,
      input: { name: "Updated Member" },
    },
  ]);
  assert.equal(profileResponse.statusCode, 200);
  assert.equal(profileResponse.body.data.profile.id, memberId);
  assert.equal(updateResponse.statusCode, 200);
  assert.equal(updateResponse.body.data.profile.name, "Updated Member");
});

test("password change verifies, hashes, and increments token version", async () => {
  const originalFindById = User.findById;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const oldPassword = "CurrentPass1!";
  const newPassword = "NewSecurePass2!";
  const storedUser = {
    _id: memberId,
    password: await hashPassword(oldPassword),
    tokenVersion: 9,
  };
  const updates = [];

  User.findById = (id) => {
    assert.equal(String(id), memberId);
    return {
      select: async (projection) => {
        assert.equal(projection, "+password +tokenVersion");
        return storedUser;
      },
    };
  };
  User.findOneAndUpdate = async (filter, update, options) => {
    updates.push({ filter, update, options });
    storedUser.password = update.$set.password;
    storedUser.tokenVersion += update.$inc.tokenVersion;
    return storedUser;
  };

  const makeResponse = () => ({
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  const invoke = async (current, next) => {
    const response = makeResponse();
    await changePassword(
      {
        user: { id: memberId },
        body: { currentPassword: current, newPassword: next },
      },
      response,
      (error) => {
        throw error;
      }
    );

    return response;
  };

  try {
    await assert.rejects(
      invoke("WrongCurrent1!", newPassword),
      (error) => error.statusCode === 401
    );
    assert.equal(updates.length, 0);

    await assert.rejects(
      invoke(oldPassword, "weak"),
      (error) => error.statusCode === 400
    );
    await assert.rejects(
      invoke(oldPassword, oldPassword),
      (error) => error.statusCode === 400
    );
    assert.equal(updates.length, 0);

    const response = await invoke(oldPassword, newPassword);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data, null);
    assert.deepEqual(updates[0].filter, {
      _id: memberId,
      tokenVersion: 9,
    });
    assert.deepEqual(updates[0].update.$unset, {
      passwordResetTokenHash: 1,
      passwordResetExpiresAt: 1,
      lockUntil: 1,
    });
    assert.equal(updates[0].update.$set.failedLoginAttempts, 0);
    assert.deepEqual(updates[0].update.$inc, { tokenVersion: 1 });
    assert.notEqual(updates[0].update.$set.password, newPassword);
    assert.equal(
      await comparePassword(newPassword, updates[0].update.$set.password),
      true
    );
    assert.equal(storedUser.tokenVersion, 10);
  } finally {
    User.findById = originalFindById;
    User.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
