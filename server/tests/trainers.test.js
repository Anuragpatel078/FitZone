import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { authorizeRoles } from "../middleware/auth.middleware.js";
import trainersRoutes from "../routes/v1/trainers.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createTrainersService } from "../services/trainers.service.js";
import {
  parseTrainerCreate,
  parseTrainerId,
  parseTrainerListQuery,
  parseTrainerStatusUpdate,
  parseTrainerUpdate,
} from "../validators/trainer.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const ownedGymId = new mongoose.Types.ObjectId();
const secondOwnedGymId = new mongoose.Types.ObjectId();
const trainerId = new mongoose.Types.ObjectId();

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

const createTrainer = (overrides = {}) => ({
  _id: trainerId,
  name: "Alex Trainer",
  email: "alex@example.com",
  phone: "+1 555 123 4567",
  profileImage: "https://images.example.com/alex.jpg",
  specialization: "Strength",
  experience: 5,
  bio: "Strength coach",
  availability: "Weekdays",
  isActive: true,
  gym: ownedGymId,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  internalNote: "must not be serialized",
  ...overrides,
});

const createBaseModels = (overrides = {}) => ({
  GymModel: {
    find: () => createQuery([{ _id: ownedGymId }]),
  },
  TrainerModel: {
    countDocuments: async () => 0,
    create: async (fields) => createTrainer(fields),
    find: () => createQuery([]),
    findOne: () => createQuery(null),
    findOneAndUpdate: () => createQuery(null),
  },
  ...overrides,
});

test("trainer list validates pagination, search, status, and rejects unsupported filters", () => {
  assert.deepEqual(
    parseTrainerListQuery({
      page: "2",
      limit: "25",
      search: " Strength ",
      status: "inactive",
    }),
    {
      page: 2,
      limit: 25,
      search: "Strength",
      isActive: false,
    }
  );
  assert.equal(parseTrainerListQuery({ status: "all" }).isActive, undefined);
  assert.equal(parseTrainerListQuery({ status: "active" }).isActive, true);

  assert.throws(() => parseTrainerListQuery({ page: "0" }), {
    statusCode: 400,
  });
  assert.throws(() => parseTrainerListQuery({ limit: "101" }), {
    statusCode: 400,
  });
  assert.throws(() => parseTrainerListQuery({ status: "pending" }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseTrainerListQuery({ gymId: ownedGymId.toString() }),
    { statusCode: 400 }
  );
});

test("trainer create and update validators enforce model constraints and field allowlists", () => {
  assert.deepEqual(
    parseTrainerCreate({
      name: " Alex Trainer ",
      email: " ALEX@Example.com ",
      phone: " +1 555 123 4567 ",
      specialization: " Strength ",
      experience: 5,
      profileImage: "/uploads/alex.jpg",
      bio: " Coach ",
    }),
    {
      name: "Alex Trainer",
      email: "alex@example.com",
      phone: "+1 555 123 4567",
      specialization: "Strength",
      experience: 5,
      profileImage: "/uploads/alex.jpg",
      bio: "Coach",
    }
  );
  assert.deepEqual(parseTrainerUpdate({ bio: null }), { bio: null });
  assert.deepEqual(parseTrainerStatusUpdate({ isActive: false }), {
    isActive: false,
  });
  assert.equal(parseTrainerId(trainerId.toString()), trainerId.toString());

  const validRequiredFields = {
    name: "Alex",
    email: "alex@example.com",
    phone: "1234567",
    specialization: "Strength",
    experience: 0,
  };
  assert.throws(
    () => parseTrainerCreate({ ...validRequiredFields, email: "bad" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseTrainerCreate({ ...validRequiredFields, experience: 1.5 }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseTrainerCreate({ ...validRequiredFields, experience: -1 }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseTrainerUpdate({ phone: "x".repeat(21) }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseTrainerUpdate({ profileImage: "javascript:alert(1)" }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseTrainerUpdate({ gym: ownedGymId.toString() }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseTrainerUpdate({ isActive: false }),
    { statusCode: 400 }
  );
  assert.throws(() => parseTrainerUpdate({}), { statusCode: 400 });
  assert.throws(() => parseTrainerStatusUpdate({ status: "inactive" }), {
    statusCode: 400,
  });
  assert.throws(() => parseTrainerId("invalid"), { statusCode: 400 });
});

test("trainer listing is restricted to owner gyms and applies deterministic pagination", async () => {
  let ownerFilter;
  let queryFilter;
  let sortValue;
  let skipValue;
  let limitValue;
  let projection;
  const trainer = createTrainer();
  const service = createTrainersService(createBaseModels({
    GymModel: {
      find(filter) {
        ownerFilter = filter;
        return createQuery([{ _id: ownedGymId }]);
      },
    },
    TrainerModel: {
      async countDocuments(filter) {
        queryFilter = filter;
        return 26;
      },
      find(filter) {
        queryFilter = filter;
        return createQuery([trainer], {
          select: (value) => { projection = value; },
          sort: (value) => { sortValue = value; },
          skip: (value) => { skipValue = value; },
          limit: (value) => { limitValue = value; },
        });
      },
    },
  }));
  const result = await service.listTrainers(ownerId, {
    page: 2,
    limit: 10,
    search: "Strength.*",
    isActive: false,
  });

  assert.deepEqual(ownerFilter, { owner: ownerId });
  assert.deepEqual(queryFilter.gym, { $in: [ownedGymId] });
  assert.equal(queryFilter.isActive, false);
  assert.equal(queryFilter.$or[0].name.test("strength.*"), true);
  assert.equal(queryFilter.$or[0].name.test("strengthABC"), false);
  assert.deepEqual(sortValue, { createdAt: -1, _id: -1 });
  assert.equal(skipValue, 10);
  assert.equal(limitValue, 10);
  assert.match(projection, /name email phone/);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    total: 26,
    totalPages: 3,
  });
  assert.equal(result.trainers[0].gymId, ownedGymId.toString());
  assert.equal("internalNote" in result.trainers[0], false);
  assert.equal("owner" in result.trainers[0], false);
});

test("trainer details and updates conceal trainers outside the owner's gyms", async () => {
  let detailFilter;
  let updateCalled = false;
  const service = createTrainersService(createBaseModels({
    TrainerModel: {
      findOne(filter) {
        detailFilter = filter;
        return createQuery(null);
      },
      findOneAndUpdate() {
        updateCalled = true;
        return createQuery(null);
      },
    },
  }));

  await assert.rejects(service.getTrainerDetails(ownerId, trainerId.toString()), {
    statusCode: 404,
  });
  await assert.rejects(
    service.updateTrainer(ownerId, trainerId.toString(), { bio: "New bio" }),
    { statusCode: 404 }
  );
  assert.deepEqual(detailFilter, {
    _id: trainerId.toString(),
    gym: { $in: [ownedGymId] },
  });
  assert.equal(updateCalled, false);
});

test("trainer creation derives its gym from the owner and rejects ambiguous scope", async () => {
  let createdFields;
  const service = createTrainersService(createBaseModels({
    TrainerModel: {
      async create(fields) {
        createdFields = fields;
        return createTrainer({ ...fields });
      },
    },
  }));
  const trainerFields = {
    name: "Alex Trainer",
    email: "alex@example.com",
    phone: "1234567",
    specialization: "Strength",
    experience: 5,
  };
  const result = await service.createTrainer(ownerId, trainerFields);

  assert.equal(createdFields.gym, ownedGymId);
  assert.equal(result.trainer.id, trainerId.toString());
  assert.equal("gym" in result.trainer, false);

  let createCalled = false;
  const multiGymService = createTrainersService(createBaseModels({
    GymModel: {
      find: () => createQuery([
        { _id: ownedGymId },
        { _id: secondOwnedGymId },
      ]),
    },
    TrainerModel: {
      create: async () => {
        createCalled = true;
      },
    },
  }));
  await assert.rejects(
    multiGymService.createTrainer(ownerId, trainerFields),
    { statusCode: 409 }
  );
  assert.equal(createCalled, false);
});

test("duplicate trainer email returns a safe conflict", async () => {
  const service = createTrainersService(createBaseModels({
    TrainerModel: {
      create: async () => {
        const error = new Error("duplicate key contains database details");
        error.code = 11000;
        throw error;
      },
    },
  }));

  await assert.rejects(
    service.createTrainer(ownerId, {
      name: "Alex",
      email: "alex@example.com",
      phone: "1234567",
      specialization: "Strength",
      experience: 5,
    }),
    {
      statusCode: 409,
      message: "A trainer with this email already exists for this gym.",
    }
  );
});

test("trainer profile updates change only permitted fields within an owned gym", async () => {
  let updateFilter;
  let updateValue;
  let updateOptions;
  const service = createTrainersService(createBaseModels({
    TrainerModel: {
      findOne: () => createQuery(createTrainer()),
      findOneAndUpdate(filter, update, options) {
        updateFilter = filter;
        updateValue = update;
        updateOptions = options;
        return createQuery(createTrainer({ bio: "Updated bio" }));
      },
    },
  }));
  const result = await service.updateTrainer(
    ownerId,
    trainerId.toString(),
    { bio: "Updated bio" }
  );

  assert.deepEqual(updateFilter, { _id: trainerId, gym: ownedGymId });
  assert.deepEqual(updateValue, { $set: { bio: "Updated bio" } });
  assert.equal(updateOptions.runValidators, true);
  assert.equal(result.trainer.bio, "Updated bio");
});

test("status updates remain owner-scoped and return the updated state", async () => {
  let updateFilter;
  let updateValue;
  const service = createTrainersService(createBaseModels({
    TrainerModel: {
      findOne: () => createQuery(createTrainer()),
      findOneAndUpdate(filter, update) {
        updateFilter = filter;
        updateValue = update;
        return createQuery(createTrainer({ isActive: false }));
      },
    },
  }));
  const result = await service.updateTrainerStatus(
    ownerId,
    trainerId.toString(),
    { isActive: false }
  );

  assert.deepEqual(updateFilter, { _id: trainerId, gym: ownedGymId });
  assert.deepEqual(updateValue, { $set: { isActive: false } });
  assert.equal(result.trainer.isActive, false);
});

test("trainer routes are owner-only, use CSRF for mutations, and are registered", () => {
  const authorize = (user) => {
    let receivedError;
    authorizeRoles("owner")({ user }, {}, (error) => {
      receivedError = error;
    });

    return receivedError;
  };

  assert.equal(authorize({ role: "owner" }), undefined);
  assert.equal(authorize({ role: "member" }).statusCode, 403);
  assert.equal(authorize(null).statusCode, 401);
  assert.equal(
    trainersRoutes.stack.some(
      (layer) => layer.name === "noStoreMiddleware"
    ),
    true
  );

  const routeMethods = trainersRoutes.stack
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
      "get /:trainerId",
      "patch /:trainerId",
      "patch /:trainerId/status",
      "post /",
    ].sort()
  );
  for (const route of routeMethods.filter(({ method }) =>
    ["patch", "post"].includes(method)
  )) {
    assert.equal(route.handlers.includes("requireCsrfToken"), true);
  }
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === trainersRoutes),
    true
  );
});
