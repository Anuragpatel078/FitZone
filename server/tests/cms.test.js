import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import {
  authorizeRoles,
  protect,
} from "../middleware/auth.middleware.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Trainer from "../models/Trainer.js";
import cmsRoutes from "../routes/v1/cms.routes.js";
import publicWebsiteRoutes from "../routes/v1/public-website.routes.js";
import publicTrainersRoutes from "../routes/v1/public-trainers.routes.js";
import v1Routes from "../routes/v1/index.js";
import { createCmsService } from "../services/cms.service.js";
import {
  createPublicWebsiteService,
} from "../services/publicWebsite.service.js";
import {
  createPublicTrainersService,
} from "../services/publicTrainers.service.js";
import {
  parseCmsAboutUpdate,
  parseCmsFacilitiesUpdate,
  parseCmsGymId,
  parseCmsPublicationUpdate,
} from "../validators/cms.validator.js";

const ownerId = new mongoose.Types.ObjectId();
const gymId = new mongoose.Types.ObjectId();
const otherGymId = new mongoose.Types.ObjectId();
const trainerId = new mongoose.Types.ObjectId();
const planId = new mongoose.Types.ObjectId();
const facilityId = new mongoose.Types.ObjectId();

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
  skip(skip) {
    handlers.skip?.(skip);
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

const makeGym = (overrides = {}) => ({
  _id: gymId,
  name: "FitZone Central",
  description: "Strength training",
  about: "Legacy about",
  coverImage: "/uploads/cover.webp",
  facilities: ["Weights"],
  owner: ownerId,
  websiteContent: {
    aboutDraft: {
      headline: "Our gym",
      introduction: "A welcoming gym.",
      description: "",
      mission: "",
      imageUrl: null,
    },
    aboutPublished: {
      headline: "Our gym",
      introduction: "A welcoming gym.",
      description: "",
      mission: "",
      imageUrl: null,
    },
    aboutPublishedAt: new Date("2026-01-01T00:00:00.000Z"),
    facilitiesDraft: [{
      _id: facilityId,
      title: "Weights",
      description: "",
      imageUrl: null,
      displayOrder: 0,
    }],
    facilitiesPublished: [{
      _id: facilityId,
      title: "Weights",
      description: "",
      imageUrl: null,
      displayOrder: 0,
    }],
    facilitiesPublishedAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  internalNote: "private",
  ...overrides,
});

test("CMS validators reject invalid IDs, unknown fields, and unsafe publication input", () => {
  assert.throws(() => parseCmsGymId("bad-id"), { statusCode: 400 });
  assert.throws(
    () => parseCmsAboutUpdate({
      action: "publish",
      headline: "A gym",
      introduction: "Welcome",
      description: "",
      mission: "",
      imageUrl: null,
      owner: String(ownerId),
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseCmsAboutUpdate({
      action: "publish",
      headline: "",
      introduction: "",
      description: "",
      mission: "",
      imageUrl: null,
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseCmsFacilitiesUpdate({
      action: "publish",
      facilities: [{ title: "Weights", displayOrder: -1 }],
    }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseCmsPublicationUpdate({ isPublished: true, price: 1 }),
    { statusCode: 400 }
  );
  assert.deepEqual(parseCmsAboutUpdate({ action: "unpublish" }), {
    action: "unpublish",
    content: null,
  });
  assert.deepEqual(parseCmsFacilitiesUpdate({ action: "unpublish" }), {
    action: "unpublish",
    facilities: null,
  });
  assert.throws(
    () => parseCmsFacilitiesUpdate({
      action: "unpublish",
      facilities: [{ title: "Not allowed" }],
    }),
    { statusCode: 400 }
  );
});

test("legacy trainers and plans default to unpublished until an owner opts in", () => {
  const trainer = new Trainer({
    name: "Coach",
    email: "coach@example.test",
    phone: "5551234567",
    specialization: "Strength",
    experience: 2,
    gym: gymId,
  });
  const plan = new MembershipPlan({
    name: "Monthly",
    duration: 30,
    price: 99,
    gym: gymId,
  });

  assert.equal(trainer.isPublished, false);
  assert.equal(plan.isPublished, false);
});

test("CMS About updates remain owner-scoped and draft saves preserve published content", async () => {
  const savedUpdates = [];
  const gym = makeGym();
  const GymModel = {
    findOne(filter) {
      assert.deepEqual(filter, { _id: gymId, owner: ownerId });
      return createQuery(gym);
    },
    findOneAndUpdate(filter, update) {
      assert.deepEqual(filter, { _id: gymId, owner: ownerId });
      savedUpdates.push(update);
      return createQuery(makeGym({
        websiteContent: {
          ...gym.websiteContent,
          aboutDraft: update.$set["websiteContent.aboutDraft"],
        },
      }));
    },
  };
  const service = createCmsService({ GymModel });
  const content = {
    headline: "New draft",
    introduction: "Draft introduction.",
    description: "",
    mission: "",
    imageUrl: null,
  };

  const result = await service.updateAbout(ownerId, gymId, {
    action: "draft",
    content,
  });

  assert.deepEqual(savedUpdates[0], {
    $set: { "websiteContent.aboutDraft": content },
  });
  assert.equal(result.sections.about.status, "published");
  assert.equal(result.sections.about.published.headline, "Our gym");
  assert.equal(result.sections.about.draft.headline, "New draft");
  assert.equal(JSON.stringify(result).includes("private"), false);
});

test("CMS rejects gyms not owned by the authenticated owner", async () => {
  const service = createCmsService({
    GymModel: {
      findOne(filter) {
        assert.deepEqual(filter, { _id: otherGymId, owner: ownerId });
        return createQuery(null);
      },
    },
  });

  test("About and Facilities unpublish clears only published copies and preserves drafts", async () => {
    let updatedGym = makeGym();
    const updates = [];
    const service = createCmsService({
      GymModel: {
        findOne: () => createQuery(updatedGym),
        findOneAndUpdate(filter, update) {
          assert.deepEqual(filter, { _id: gymId, owner: ownerId });
          updates.push(update);
          const content = { ...updatedGym.websiteContent };
          Object.keys(update.$unset).forEach((path) => {
            delete content[path.replace("websiteContent.", "")];
          });
          updatedGym = makeGym({ websiteContent: content });
          return createQuery(updatedGym);
        },
      },
    });

    const about = await service.updateAbout(ownerId, gymId, {
      action: "unpublish",
      content: null,
    });
    const facilities = await service.updateFacilities(ownerId, gymId, {
      action: "unpublish",
      facilities: null,
    });

    assert.deepEqual(updates[0], {
      $unset: {
        "websiteContent.aboutPublished": 1,
        "websiteContent.aboutPublishedAt": 1,
      },
    });
    assert.deepEqual(updates[1], {
      $unset: {
        "websiteContent.facilitiesPublished": 1,
        "websiteContent.facilitiesPublishedAt": 1,
      },
    });
    assert.equal(about.sections.about.status, "draft");
    assert.equal(about.sections.about.draft.headline, "Our gym");
    assert.equal(about.sections.about.published, null);
    assert.equal(facilities.sections.facilities.status, "draft");
    assert.equal(facilities.sections.facilities.draft[0].title, "Weights");
    assert.equal(facilities.sections.facilities.published, null);
  });

  test("owners receive their full gym choices for explicit CMS selection", async () => {
    let queryFilter;
    const service = createCmsService({
      GymModel: {
        find(filter) {
          queryFilter = filter;
          return createQuery([
            { _id: gymId, name: "Gym A", owner: ownerId },
            { _id: otherGymId, name: "Gym B", owner: ownerId },
          ]);
        },
      },
    });

    assert.deepEqual(await service.listOwnedGyms(ownerId), {
      gyms: [
        { id: gymId.toString(), name: "Gym A" },
        { id: otherGymId.toString(), name: "Gym B" },
      ],
    });
    assert.deepEqual(queryFilter, { owner: ownerId });
  });

  await assert.rejects(service.getCms(ownerId, otherGymId), {
    statusCode: 404,
  });
});

test("inactive trainer and plans cannot be published; item updates remain gym-scoped", async () => {
  let trainerFilter;
  let planFilter;
  const service = createCmsService({
    GymModel: {
      findOne: () => createQuery(makeGym()),
    },
    TrainerModel: {
      findOneAndUpdate(filter) {
        trainerFilter = filter;
        return createQuery(null);
      },
      findOne: () => createQuery({ isActive: false }),
    },
    MembershipPlanModel: {
      findOneAndUpdate(filter) {
        planFilter = filter;
        return createQuery(null);
      },
      findOne: () => createQuery({ isActive: false }),
    },
  });

  await assert.rejects(
    service.updateTrainerPublication(ownerId, gymId, trainerId, true),
    { statusCode: 409 }
  );
  await assert.rejects(
    service.updatePlanPublication(ownerId, gymId, planId, true),
    { statusCode: 409 }
  );
  assert.deepEqual(trainerFilter, {
    _id: trainerId,
    gym: gymId,
    isActive: true,
  });
  assert.deepEqual(planFilter, {
    _id: planId,
    gym: gymId,
    isActive: true,
    price: { $gt: 0, $lte: Number.MAX_SAFE_INTEGER / 100 },
    $expr: { $eq: ["$price", { $round: ["$price", 2] }] },
  });
});

test("trainer and plan visibility writes only isPublished within the selected gym", async () => {
  const updates = [];
  const service = createCmsService({
    GymModel: {
      findOne: () => createQuery(makeGym()),
    },
    TrainerModel: {
      findOneAndUpdate(filter, update) {
        assert.deepEqual(filter, { _id: trainerId, gym: gymId, isActive: true });
        updates.push(update);
        return createQuery({
          _id: trainerId,
          name: "Trainer",
          specialization: "Strength",
          experience: 4,
          isActive: true,
          isPublished: true,
        });
      },
    },
    MembershipPlanModel: {
      findOneAndUpdate(filter, update) {
        assert.deepEqual(filter, { _id: planId, gym: gymId });
        updates.push(update);
        return createQuery({
          _id: planId,
          name: "Plan",
          duration: 30,
          price: 999,
          features: [],
          isActive: true,
          isPublished: false,
        });
      },
    },
  });

  const trainer = await service.updateTrainerPublication(
    ownerId,
    gymId,
    trainerId,
    true
  );
  const plan = await service.updatePlanPublication(
    ownerId,
    gymId,
    planId,
    false
  );

  assert.deepEqual(updates, [
    { $set: { isPublished: true } },
    { $set: { isPublished: false } },
  ]);
  assert.equal(trainer.trainer.isPublished, true);
  assert.equal(plan.plan.isPublished, false);
  assert.equal(plan.plan.price, 999);
});

test("public website returns only explicitly published content and safe fields", async () => {
  let projection;
  const service = createPublicWebsiteService({
    GymModel: {
      find: () => createQuery([{ _id: gymId }]),
      findOne: () => createQuery(makeGym({
        contactInfo: {
          phone: "+91 80 0000 0000",
          email: "hello@fitzone.example",
        },
        address: {
          line1: "12 Fitness Road",
          line2: "",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560001",
          country: "India",
        },
        websiteContent: {
          aboutPublishedAt: null,
          aboutPublished: {
            headline: "Draft should not be public",
            introduction: "not published",
          },
          facilitiesPublishedAt: null,
          facilitiesPublished: [],
        },
      }), {
        select: (value) => { projection = value; },
      }),
    },
  });

  const result = await service.getPublicWebsite();

  assert.equal(projection.includes("owner"), false);
  assert.equal(projection.includes("contactInfo.email"), true);
  assert.equal(result.gymName, "FitZone Central");
  assert.deepEqual(result.contact, {
    email: "hello@fitzone.example",
    phone: "+91 80 0000 0000",
    address: {
      line1: "12 Fitness Road",
      line2: "",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
      country: "India",
    },
  });
  assert.equal(result.about, null);
  assert.deepEqual(result.facilities, []);
  assert.equal(JSON.stringify(result).includes("Draft should not be public"), false);
  assert.equal(JSON.stringify(result).includes("private"), false);
});

test("public trainers include only active published profiles with safe projections", async () => {
  let filter;
  let projection;
  const service = createPublicTrainersService({
    GymModel: {
      find: () => createQuery([{ _id: gymId }]),
    },
    TrainerModel: {
      find(query) {
        filter = query;
        return createQuery([{
          _id: trainerId,
          name: "Trainer",
          specialization: "Strength",
          experience: 5,
          bio: "Coach",
          isActive: true,
          isPublished: true,
          gym: gymId,
          email: "private@example.test",
        }], {
          select: (value) => { projection = value; },
        });
      },
    },
  });

  const result = await service.listPublicTrainers();

  assert.deepEqual(filter, { gym: gymId, isActive: true, isPublished: true });
  assert.equal(projection.includes("email"), false);
  assert.equal(result.trainers[0].id, trainerId.toString());
  assert.equal(JSON.stringify(result).includes("private@example.test"), false);
});

test("CMS mutations require owner routes, CSRF, no-store, and are registered", () => {
  assert.equal(
    cmsRoutes.stack.some((layer) => layer.name === "noStoreMiddleware"),
    true
  );
  const mutationRoutes = cmsRoutes.stack
    .filter((layer) => layer.route && layer.route.methods.patch);
  const mutations = mutationRoutes
    .map((layer) => layer.route.stack.map((item) => item.handle.name));
  assert.equal(mutations.length, 4);
  assert.equal(
    mutationRoutes.every((layer) => layer.route.stack[0].handle === protect),
    true
  );
  assert.equal(
    mutationRoutes.every((layer) =>
      layer.route.stack[2].handle.name === "requireCsrfToken"
    ),
    true
  );
  assert.equal(
    mutations.every((handlers) => handlers.includes("requireCsrfToken")),
    true
  );
  let authorizationError;
  authorizeRoles("owner")(
    { user: { role: "owner" } },
    {},
    (error) => { authorizationError = error; }
  );
  assert.equal(authorizationError, undefined);
  authorizeRoles("owner")(
    { user: { role: "member" } },
    {},
    (error) => { authorizationError = error; }
  );
  assert.equal(authorizationError.statusCode, 403);
  assert.equal(
    publicWebsiteRoutes.stack.some((layer) => layer.name === "noStoreMiddleware"),
    true
  );
  assert.equal(
    publicTrainersRoutes.stack.some((layer) => layer.name === "noStoreMiddleware"),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === cmsRoutes),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === publicWebsiteRoutes),
    true
  );
  assert.equal(
    v1Routes.stack.some((layer) => layer.handle === publicTrainersRoutes),
    true
  );
});
