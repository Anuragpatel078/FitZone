import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import settingsRoutes from "../routes/v1/settings.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createSettingsService } from "../services/settings.service.js";
import {
  parseSettingsGymId,
  parseSettingsGymUpdate,
  parseSettingsProfileUpdate,
} from "../validators/settings.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const otherGymId = new mongoose.Types.ObjectId();
const userId = ownerId;

const createQuery = (value, handlers = {}) => ({
  select(projection) {
    handlers.select?.(projection);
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

const makeGym = (overrides = {}) => ({
  _id: ownedGymId,
  name: "FitZone Central",
  description: "Strength and conditioning",
  about: "Training for every level.",
  logo: "https://cdn.example.com/logo.png",
  coverImage: "/uploads/cover.webp",
  contactInfo: {
    email: "hello@fitzone.example",
    phone: "+1 555 123 4567",
  },
  address: {
    line1: "100 Main Street",
    line2: "Suite 2",
    city: "Springfield",
    state: "State",
    postalCode: "12345",
    country: "United States",
  },
  socialLinks: {
    website: "https://fitzone.example",
    facebook: null,
    instagram: "https://instagram.com/fitzone",
    youtube: null,
  },
  facilities: ["Weights", "Pool"],
  owner: ownerId,
  internalNote: "must not be serialized",
  ...overrides,
});

const makeUser = (overrides = {}) => ({
  _id: userId,
  name: "Owner Name",
  email: "owner@example.com",
  phone: "+1 555 222 3333",
  profileImage: "/uploads/owner.webp",
  role: "owner",
  password: "must not be serialized",
  tokenVersion: 8,
  emailVerificationTokenHash: "must not be serialized",
  ...overrides,
});

const createModels = (overrides = {}) => ({
  UserModel: {
    findOne: () => createQuery(makeUser()),
    findOneAndUpdate: () => createQuery(makeUser()),
  },
  GymModel: {
    find: () => createQuery([{ _id: ownedGymId, name: "FitZone Central" }]),
    findOne: () => createQuery(makeGym()),
    findOneAndUpdate: () => createQuery(makeGym()),
  },
  ...overrides,
});

test("settings validators allow only safe profile and supported gym fields", () => {
  assert.deepEqual(
    parseSettingsProfileUpdate({
      name: "  Owner Name  ",
      phone: " +1 555 111 2222 ",
      profileImage: "/uploads/owner.webp",
    }),
    {
      name: "Owner Name",
      phone: "+1 555 111 2222",
      profileImage: "/uploads/owner.webp",
    }
  );
  assert.throws(
    () => parseSettingsProfileUpdate({ email: "new@example.com" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsProfileUpdate({ role: "owner" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsProfileUpdate({
      profileImage: "javascript:alert(1)",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsProfileUpdate(null),
    { statusCode: 400 }
  );

  assert.deepEqual(
    parseSettingsGymUpdate({
      name: " FitZone North ",
      description: " Movement and strength ",
      about: "A welcoming gym.",
      logo: "https://cdn.example.com/logo.png",
      coverImage: "/uploads/cover.webp",
      contactInfo: {
        email: " HELLO@FITZONE.EXAMPLE ",
        phone: "+1 555 123 4567",
      },
      address: {
        line1: "1 Main Street",
        line2: "Floor 2",
        city: "Springfield",
        state: "State",
        postalCode: "12345",
        country: "United States",
      },
      socialLinks: {
        website: "https://fitzone.example",
        instagram: "https://instagram.com/fitzone",
      },
      facilities: ["Weights", "Pool"],
    }),
    {
      name: "FitZone North",
      description: "Movement and strength",
      about: "A welcoming gym.",
      logo: "https://cdn.example.com/logo.png",
      coverImage: "/uploads/cover.webp",
      "contactInfo.email": "hello@fitzone.example",
      "contactInfo.phone": "+1 555 123 4567",
      "address.line1": "1 Main Street",
      "address.line2": "Floor 2",
      "address.city": "Springfield",
      "address.state": "State",
      "address.postalCode": "12345",
      "address.country": "United States",
      "socialLinks.website": "https://fitzone.example",
      "socialLinks.instagram": "https://instagram.com/fitzone",
      facilities: ["Weights", "Pool"],
    }
  );
});

test("gym settings validation rejects unmodeled, malformed and unsafe values", () => {
  assert.throws(
    () => parseSettingsGymUpdate({ owner: ownerId.toString() }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({ openingHours: { monday: "9-5" } }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({ contactInfo: { email: "not-an-email" } }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({
      socialLinks: { website: "http://insecure.example" },
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({
      logo: "https://user:password@cdn.example.com/logo.png",
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({
      address: { country: "  " },
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({ facilities: ["Pool", " pool "] }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseSettingsGymUpdate({}),
    { statusCode: 400 }
  );
  assert.throws(() => parseSettingsGymId("not-an-id"), { statusCode: 400 });
});

test("settings overview derives owner scope and serializes only safe profile and gym choices", async () => {
  let userFilter;
  let userProjection;
  let gymFilter;
  let gymProjection;
  let gymSort;
  const service = createSettingsService(createModels({
    UserModel: {
      findOne(filter) {
        userFilter = filter;
        return createQuery(makeUser(), {
          select: (projection) => { userProjection = projection; },
        });
      },
    },
    GymModel: {
      find(filter) {
        gymFilter = filter;
        return createQuery(
          [{ _id: ownedGymId, name: "FitZone Central" }],
          {
            select: (projection) => { gymProjection = projection; },
            sort: (sort) => { gymSort = sort; },
          }
        );
      },
    },
  }));
  const result = await service.getOverview(ownerId);

  assert.deepEqual(userFilter, { _id: ownerId, role: "owner" });
  assert.equal(userProjection, "name email phone profileImage");
  assert.deepEqual(gymFilter, { owner: ownerId });
  assert.equal(gymProjection, "_id name");
  assert.deepEqual(gymSort, { name: 1, _id: 1 });
  assert.deepEqual(result, {
    profile: {
      id: userId.toString(),
      name: "Owner Name",
      email: "owner@example.com",
      phone: "+1 555 222 3333",
      profileImage: "/uploads/owner.webp",
    },
    gyms: [{ id: ownedGymId.toString(), name: "FitZone Central" }],
  });
  assert.equal(JSON.stringify(result).includes("must not be serialized"), false);
});

test("gym settings detail and updates require the explicitly selected owned gym", async () => {
  let detailFilter;
  let updateFilter;
  let updateDocument;
  let updateOptions;
  const gym = makeGym();
  const service = createSettingsService(createModels({
    GymModel: {
      findOne(filter) {
        detailFilter = filter;
        return createQuery(
          filter._id.equals(otherGymId) ? null : gym
        );
      },
      findOneAndUpdate(filter, update, options) {
        updateFilter = filter;
        updateDocument = update;
        updateOptions = options;
        return createQuery(gym);
      },
    },
  }));

  const details = await service.getGymSettings(ownerId, ownedGymId);
  assert.deepEqual(detailFilter, { _id: ownedGymId, owner: ownerId });
  assert.equal(details.gym.name, "FitZone Central");
  assert.equal("owner" in details.gym, false);
  assert.equal("internalNote" in details.gym, false);

  const updated = await service.updateGymSettings(
    ownerId,
    ownedGymId,
    { name: "FitZone North", "address.city": "North City" }
  );
  assert.deepEqual(updateFilter, { _id: ownedGymId, owner: ownerId });
  assert.deepEqual(updateDocument, {
    $set: { name: "FitZone North", "address.city": "North City" },
  });
  assert.deepEqual(updateOptions, { returnDocument: "after", runValidators: true });
  assert.equal(updated.gym.name, "FitZone Central");

  await assert.rejects(
    service.getGymSettings(ownerId, otherGymId),
    { statusCode: 404 }
  );
});

test("profile updates change only permitted owner fields and never update email", async () => {
  let filter;
  let update;
  let options;
  let projection;
  const service = createSettingsService(createModels({
    UserModel: {
      findOne: () => createQuery(makeUser()),
      findOneAndUpdate(query, fields, updateOptions) {
        filter = query;
        update = fields;
        options = updateOptions;
        return createQuery(makeUser({ name: "Updated Owner" }), {
          select: (value) => { projection = value; },
        });
      },
    },
  }));

  const result = await service.updateProfile(
    ownerId,
    parseSettingsProfileUpdate({
      name: "Updated Owner",
      phone: "+1 555 111 2222",
    })
  );

  assert.deepEqual(filter, { _id: ownerId, role: "owner" });
  assert.deepEqual(update, {
    $set: { name: "Updated Owner", phone: "+1 555 111 2222" },
  });
  assert.deepEqual(options, { returnDocument: "after", runValidators: true });
  assert.equal(projection, "name email phone profileImage");
  assert.equal(result.profile.email, "owner@example.com");
  assert.equal("password" in result.profile, false);
});

test("duplicate gym names become a safe conflict without exposing database errors", async () => {
  const service = createSettingsService(createModels({
    GymModel: {
      findOneAndUpdate: () => {
        const error = new Error("duplicate key value: private index details");
        error.code = 11000;
        throw error;
      },
    },
  }));

  await assert.rejects(
    service.updateGymSettings(ownerId, ownedGymId, { name: "FitZone" }),
    (error) => {
      assert.equal(error.statusCode, 409);
      assert.equal(
        error.message,
        "A gym with this name already exists in your account."
      );
      assert.equal(error.message.includes("private index details"), false);
      return true;
    }
  );
});

test("settings routes are owner-only, no-store, CSRF protected for writes, and registered", () => {
  assert.equal(
    settingsRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  for (const path of ["/", "/gyms/:gymId"]) {
    const route = settingsRoutes.stack.find(
      (layer) => layer.route?.path === path
    );
    assert.ok(route);
    assert.equal(route.route.methods.get, true);
    assert.ok(route.route.stack.length >= 3);
  }

  for (const path of ["/profile", "/gyms/:gymId"]) {
    const route = settingsRoutes.stack.find(
      (layer) => layer.route?.path === path
        && layer.route.methods.patch
    );
    assert.ok(route);
    assert.equal(
      route.route.stack.some(
        (layer) => layer.handle.name === "requireCsrfToken"
      ),
      true
    );
  }

  let receivedError;
  authorizeRoles("owner")(
    { user: { role: "user" } },
    {},
    (error) => { receivedError = error; }
  );
  assert.equal(receivedError.statusCode, 403);
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === settingsRoutes),
    true
  );
});

test("nullable gym text and independent facilities patches keep required fields strict", () => {
  const text = { description: null, about: null };
  assert.deepEqual(parseSettingsGymUpdate(text), text);
  assert.deepEqual(parseSettingsGymUpdate({ facilities: [" Studio "] }), { facilities: ["Studio"] });
  assert.throws(() => parseSettingsGymUpdate({ name: null }), { statusCode: 400 });
});
