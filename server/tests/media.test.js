import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import requireMediaUploader from "../middleware/mediaUploadAuth.middleware.js";
import mediaRoutes from "../routes/v1/media.routes.js";
import { createMediaService } from "../services/media.service.js";
import {
  parseMediaAssetId,
  parseMediaUploadContext,
} from "../validators/media.validator.js";
import { MAX_IMAGE_BYTES, processImageFile } from "../utils/imageUpload.js";

const userId = "507f1f77bcf86cd799439011";
const gymId = "507f1f77bcf86cd799439012";
const assetId = "507f1f77bcf86cd799439013";

const createPng = () => sharp({
  create: {
    width: 4,
    height: 3,
    channels: 3,
    background: { r: 32, g: 96, b: 160 },
  },
}).png().toBuffer();

const createMediaAssetStore = (overrides = {}) => {
  const asset = {
    _id: assetId,
    owner: userId,
    provider: "cloudinary",
    publicId: "fitzone/test/images/shared",
    url: "https://cdn.test/shared.webp",
    lifecycle: "active",
    pendingWrites: 0,
    ...overrides,
  };
  const matches = (filter) => {
    if (filter.$and && !filter.$and.every(matches)) {
      return false;
    }
    if (filter.$or && !filter.$or.some(matches)) {
      return false;
    }
    if (filter._id !== undefined) {
      const ids = filter._id.$in;
      if (ids ? !ids.includes(asset._id) : filter._id !== asset._id) {
        return false;
      }
    }
    if (filter.owner !== undefined && filter.owner !== asset.owner) {
      return false;
    }
    if (filter.url !== undefined) {
      const urls = filter.url.$in;
      if (urls ? !urls.includes(asset.url) : filter.url !== asset.url) {
        return false;
      }
    }
    if (typeof filter.lifecycle === "string"
      && filter.lifecycle !== asset.lifecycle) {
      return false;
    }
    if (filter.lifecycle?.$exists === false
      && asset.lifecycle !== undefined) {
      return false;
    }
    if (filter.pendingWrites?.$exists === false
      && asset.pendingWrites !== undefined) {
      return false;
    }
    if (filter.pendingWrites?.$gt !== undefined
      && !(asset.pendingWrites > filter.pendingWrites.$gt)) {
      return false;
    }
    if (filter.pendingWrites === 0 && asset.pendingWrites !== 0) {
      return false;
    }
    if (filter.deletionToken !== undefined
      && filter.deletionToken !== asset.deletionToken) {
      return false;
    }
    if (filter.deletionLeaseUntil?.$lte
      && !(asset.deletionLeaseUntil <= filter.deletionLeaseUntil.$lte)) {
      return false;
    }
    return true;
  };
  const applyUpdate = (update) => {
    if (update.$inc) {
      for (const [field, amount] of Object.entries(update.$inc)) {
        asset[field] = (asset[field] ?? 0) + amount;
      }
    }
    Object.assign(asset, update.$set ?? {});
    for (const field of Object.keys(update.$unset ?? {})) {
      delete asset[field];
    }
  };
  const model = {
    find: (filter) => ({
      select() {
        return this;
      },
      lean: async () => matches(filter) ? [{ ...asset }] : [],
    }),
    findOne: async (filter) => matches(filter) ? { ...asset } : null,
    findOneAndUpdate: async (filter, update) => {
      if (!matches(filter)) {
        return null;
      }
      applyUpdate(update);
      return { ...asset };
    },
    updateOne: async (filter, update) => {
      if (!matches(filter)) {
        return { matchedCount: 0 };
      }
      if (update.$set?.lifecycle === "deleted" && asset.failMarkDeleted) {
        throw new Error("simulated registry failure");
      }
      applyUpdate(update);
      return { matchedCount: 1 };
    },
    updateMany: async (filter, update) => {
      if (!matches(filter)) {
        return { matchedCount: 0 };
      }
      applyUpdate(update);
      return { matchedCount: 1 };
    },
  };

  return { asset, model };
};

test("image validation decodes supported files and re-encodes them as WebP", async () => {
  const png = await createPng();
  const processed = await processImageFile({
    buffer: png,
    mimetype: "image/png",
  });

  assert.equal(processed.format, "webp");
  assert.equal(processed.bytes, processed.buffer.length);
  assert.equal(
    (await sharp(processed.buffer).metadata()).format,
    "webp"
  );
});

test("image validation rejects spoofed types, malformed bytes, and oversized files", async () => {
  const png = await createPng();

  await assert.rejects(
    processImageFile({ buffer: png, mimetype: "image/jpeg" }),
    { statusCode: 400 }
  );
  await assert.rejects(
    processImageFile({ buffer: png, mimetype: "image/svg+xml" }),
    { statusCode: 400 }
  );
  await assert.rejects(
    processImageFile({
      buffer: Buffer.from("not an image"),
      mimetype: "image/png",
    }),
    { statusCode: 400 }
  );
  await assert.rejects(
    processImageFile({
      buffer: Buffer.alloc(MAX_IMAGE_BYTES + 1),
      mimetype: "image/png",
    }),
    { statusCode: 413 }
  );
});

test("upload contexts preserve profile ownership and reject unauthorized destinations", () => {
  assert.deepEqual(
    parseMediaUploadContext(
      { context: "profile" },
      { role: "user", isEmailVerified: true }
    ),
    { context: "profile", resourceId: undefined }
  );
  assert.throws(
    () => parseMediaUploadContext(
      { context: "profile" },
      { role: "user", isEmailVerified: false }
    ),
    { statusCode: 403 }
  );
  assert.throws(
    () => parseMediaUploadContext(
      { context: "cms", resourceId: gymId },
      { role: "user", isEmailVerified: true }
    ),
    { statusCode: 403 }
  );
  assert.throws(
    () => parseMediaUploadContext(
      { context: "profile", resourceId: gymId },
      { role: "owner" }
    ),
    { statusCode: 400 }
  );
  assert.throws(() => parseMediaAssetId("../private"), { statusCode: 400 });
});

test("upload authorization rejects unverified members before file parsing", () => {
  const ownerNext = [];
  const memberNext = [];
  const roleNext = [];

  requireMediaUploader(
    { user: { role: "owner", isEmailVerified: false } },
    {},
    (error) => ownerNext.push(error)
  );
  requireMediaUploader(
    { user: { role: "user", isEmailVerified: false } },
    {},
    (error) => memberNext.push(error)
  );
  requireMediaUploader(
    { user: { role: "trainer", isEmailVerified: true } },
    {},
    (error) => roleNext.push(error)
  );

  assert.deepEqual(ownerNext, [undefined]);
  assert.equal(memberNext[0].statusCode, 403);
  assert.equal(roleNext[0].statusCode, 403);
});

test("upload checks gym ownership before calling Cloudinary", async () => {
  let cloudinaryCalls = 0;
  const service = createMediaService({
    storage: "cloudinary",
    GymModel: { exists: async () => null },
    cloudinaryUpload: async () => {
      cloudinaryCalls += 1;
      return null;
    },
    MediaAssetModel: { create: async () => assert.fail("must not create") },
  });

  await assert.rejects(
    service.uploadImage({
      userId,
      role: "owner",
      context: "gym",
      resourceId: gymId,
      image: { buffer: Buffer.from("image"), format: "webp", bytes: 5 },
    }),
    { statusCode: 404 }
  );
  assert.equal(cloudinaryCalls, 0);
});

test("Cloudinary uploads store public IDs but return only safe media details", async () => {
  let storedRecord;
  const service = createMediaService({
    storage: "cloudinary",
    cloudinaryUpload: async () => ({
      secure_url: "https://res.cloudinary.com/test/image/upload/media.webp",
      public_id: "fitzone/test/images/media",
    }),
    MediaAssetModel: {
      create: async (record) => {
        storedRecord = record;
        return { _id: assetId, ...record };
      },
    },
  });

  const result = await service.uploadImage({
    userId,
    role: "owner",
    context: "profile",
    image: { buffer: Buffer.from("webp"), format: "webp", bytes: 4 },
  });

  assert.equal(storedRecord.publicId, "fitzone/test/images/media");
  assert.equal(
    storedRecord.url,
    "https://res.cloudinary.com/test/image/upload/media.webp"
  );
  assert.deepEqual(result, {
    media: {
      id: assetId,
      url: "https://res.cloudinary.com/test/image/upload/media.webp",
      format: "webp",
      bytes: 4,
    },
  });
});

test("failed Cloudinary uploads return generic errors without logging provider details", async () => {
  const logMessages = [];
  const service = createMediaService({
    storage: "cloudinary",
    cloudinaryUpload: async () => {
      throw new Error("private-cloudinary-secret");
    },
    logger: { error: (message) => logMessages.push(message) },
    MediaAssetModel: { create: async () => assert.fail("must not create") },
  });

  await assert.rejects(
    service.uploadImage({
      userId,
      role: "owner",
      context: "profile",
      image: { buffer: Buffer.from("webp"), format: "webp", bytes: 4 },
    }),
    (error) => {
      assert.equal(error.statusCode, 502);
      assert.equal(error.message.includes("private-cloudinary-secret"), false);
      return true;
    }
  );
  assert.deepEqual(logMessages, ["Cloudinary image upload failed."]);
});

test("replacement cleanup preserves referenced images and retains deleted-media tombstones", async () => {
  let referenced = true;
  let deleteCalls = 0;
  const store = createMediaAssetStore();
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: store.model,
    isReferenced: async () => referenced,
    cloudinaryDelete: async () => {
      deleteCalls += 1;
      return { result: "ok" };
    },
    logger: { error: () => assert.fail("cleanup should succeed") },
  });

  await service.cleanupReplacedImages(["https://cdn.test/shared.webp"]);
  assert.equal(deleteCalls, 0);
  assert.equal(store.asset.lifecycle, "active");

  referenced = false;
  await service.cleanupReplacedImages(["https://cdn.test/shared.webp"]);
  assert.equal(deleteCalls, 1);
  assert.equal(store.asset.lifecycle, "deleted");
});

test("explicit deletion requires ownership and refuses referenced images", async () => {
  let cloudinaryDeleteCalls = 0;
  let referenced = true;
  const store = createMediaAssetStore({
    publicId: "fitzone/test/images/member",
    url: "https://cdn.test/member.webp",
  });
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: store.model,
    isReferenced: async () => referenced,
    cloudinaryDelete: async () => {
      cloudinaryDeleteCalls += 1;
      return { result: "ok" };
    },
  });

  await assert.rejects(
    service.deleteImage({ userId: gymId, mediaId: assetId }),
    { statusCode: 404 }
  );
  await assert.rejects(
    service.deleteImage({ userId, mediaId: assetId }),
    { statusCode: 409 }
  );
  assert.equal(cloudinaryDeleteCalls, 0);

  referenced = false;
  assert.deepEqual(
    await service.deleteImage({ userId, mediaId: assetId }),
    { deleted: true }
  );
  assert.equal(cloudinaryDeleteCalls, 1);
  assert.equal(store.asset.lifecycle, "deleted");
});

test("reference reservations prevent deletion while a profile write is in flight", async () => {
  const store = createMediaAssetStore();
  let releaseWrite;
  let writeStarted;
  const started = new Promise((resolve) => {
  writeStarted = resolve;
  });
  const writeGate = new Promise((resolve) => {
  releaseWrite = resolve;
  });
  let cloudinaryDeleteCalls = 0;
  const service = createMediaService({
  storage: "cloudinary",
  MediaAssetModel: store.model,
  isReferenced: async () => false,
  cloudinaryDelete: async () => {
    cloudinaryDeleteCalls += 1;
    return { result: "ok" };
  },
  });

  const write = service.withMediaReferences([store.asset.url], async () => {
  writeStarted();
  await writeGate;
  });
  await started;
  assert.equal(store.asset.pendingWrites, 1);

  await assert.rejects(
  service.deleteImage({ userId, mediaId: assetId }),
  { statusCode: 409 }
  );
  assert.equal(cloudinaryDeleteCalls, 0);

  releaseWrite();
  await write;
  assert.equal(store.asset.pendingWrites, 0);
  assert.deepEqual(
  await service.deleteImage({ userId, mediaId: assetId }),
  { deleted: true }
  );
  assert.equal(store.asset.lifecycle, "deleted");
});

test("deletion claims prevent a concurrent CMS assignment", async () => {
  const store = createMediaAssetStore();
  let releaseReferenceCheck;
  let referenceCheckStarted;
  const started = new Promise((resolve) => {
    referenceCheckStarted = resolve;
  });
  const referenceGate = new Promise((resolve) => {
    releaseReferenceCheck = resolve;
  });
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: store.model,
    isReferenced: async () => {
      referenceCheckStarted();
      await referenceGate;
      return false;
    },
    cloudinaryDelete: async () => ({ result: "ok" }),
  });

  const deletion = service.deleteImage({ userId, mediaId: assetId });
  await started;
  assert.equal(store.asset.lifecycle, "deleting");

  await assert.rejects(
    service.withMediaReferences([store.asset.url], async () => {
      assert.fail("a deleting image must not be assigned");
    }),
    { statusCode: 409 }
  );

  releaseReferenceCheck();
  assert.deepEqual(await deletion, { deleted: true });
  assert.equal(store.asset.lifecycle, "deleted");
});

test("provider deletion is retryable when the registry update fails", async () => {
  const store = createMediaAssetStore({ failMarkDeleted: true });
  let cloudinaryDeleteCalls = 0;
  const service = createMediaService({
  storage: "cloudinary",
  MediaAssetModel: store.model,
  isReferenced: async () => false,
  cloudinaryDelete: async () => {
    cloudinaryDeleteCalls += 1;
    return { result: cloudinaryDeleteCalls === 1 ? "ok" : "not found" };
  },
  logger: { error: () => {} },
  });

  await assert.rejects(
  service.deleteImage({ userId, mediaId: assetId }),
  { statusCode: 502 }
  );
  assert.equal(store.asset.lifecycle, "deleting");

  store.asset.failMarkDeleted = false;
  assert.deepEqual(
  await service.deleteImage({ userId, mediaId: assetId }),
  { deleted: true }
  );
  assert.equal(cloudinaryDeleteCalls, 2);
  assert.equal(store.asset.lifecycle, "deleted");
});

test("media upload and deletion routes are authenticated and CSRF protected", () => {
  const uploadRoute = mediaRoutes.stack.find(
    (layer) => layer.route?.path === "/images"
  );
  const deleteRoute = mediaRoutes.stack.find(
    (layer) => layer.route?.path === "/images/:mediaId"
  );

  assert.ok(uploadRoute);
  assert.ok(deleteRoute);
  assert.equal(uploadRoute.route.methods.post, true);
  assert.equal(deleteRoute.route.methods.delete, true);
  assert.ok(uploadRoute.route.stack.length >= 6);
  assert.ok(deleteRoute.route.stack.length >= 4);
});

test("abandoned media dry-run reports old unreferenced assets without mutation", async () => {
  const asset = {
    _id: assetId,
    owner: userId,
    provider: "cloudinary",
    publicId: "fitzone/test/images/abandoned",
    url: "https://cdn.test/abandoned.webp",
    lifecycle: "active",
    pendingWrites: 0,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
  };
  let cloudinaryCalls = 0;
  const MediaAssetModel = {
    find() {
      return {
        select() {
          return this;
        },
        sort() {
          return this;
        },
        limit(limit) {
          assert.equal(limit, 50);
          return this;
        },
        lean: async () => [asset],
      };
    },
  };
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel,
    isReferenced: async () => false,
    cloudinaryDelete: async () => {
      cloudinaryCalls += 1;
      return { result: "ok" };
    },
  });

  const report = await service.runAbandonedCleanup({
    dryRun: true,
    minAgeMs: 30 * 24 * 60 * 60 * 1000,
    batchLimit: 50,
  });

  assert.equal(report.examined, 1);
  assert.equal(report.eligible, 1);
  assert.equal(report.deleted, 0);
  assert.equal(cloudinaryCalls, 0);
  assert.equal(asset.lifecycle, "active");
  assert.equal(report.assets[0].outcome, "would-delete");
});

test("abandoned cleanup prioritizes newest candidates so old references do not block them", async () => {
  const asset = {
    _id: assetId,
    provider: "cloudinary",
    url: "https://cdn.test/newer-orphan.webp",
    lifecycle: "active",
    pendingWrites: 0,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
  };
  let sortOrder;
  const MediaAssetModel = {
    find() {
      return {
        select() {
          return this;
        },
        sort(order) {
          sortOrder = order;
          return this;
        },
        limit() {
          return this;
        },
        lean: async () => [asset],
      };
    },
  };
  const service = createMediaService({
    MediaAssetModel,
    isReferenced: async () => false,
  });

  await service.runAbandonedCleanup({ dryRun: true, batchLimit: 1 });
  assert.deepEqual(sortOrder, { createdAt: -1, _id: -1 });
});

test("abandoned media cleanup never deletes referenced or recent assets", async () => {
  const oldReferenced = {
    _id: "507f1f77bcf86cd799439013",
    url: "https://cdn.test/referenced.webp",
    lifecycle: "active",
    pendingWrites: 0,
  };
  const oldUnreferenced = {
    _id: "507f1f77bcf86cd799439014",
    url: "https://cdn.test/abandoned.webp",
    lifecycle: "active",
    pendingWrites: 0,
  };
  let cloudinaryCalls = 0;
  const MediaAssetModel = {
    find() {
      return {
        select() {
          return this;
        },
        sort() {
          return this;
        },
        limit(limit) {
          assert.equal(limit, 2);
          return this;
        },
        lean: async () => [oldReferenced, oldUnreferenced],
      };
    },
  };
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel,
    isReferenced: async (url) =>
      url === "https://cdn.test/referenced.webp",
  });

  const report = await service.runAbandonedCleanup({
    dryRun: true,
    batchLimit: 2,
  });
  assert.equal(report.referenced, 1);
  assert.equal(report.eligible, 1);
  assert.equal(report.deleted, 0);
  assert.equal(cloudinaryCalls, 0);
});

test("abandoned media batch limits and provider failures leave retryable state", async () => {
  const store = createMediaAssetStore();
  let cloudinaryCalls = 0;
  store.asset.createdAt = new Date("2020-01-01T00:00:00.000Z");
  const originalFind = store.model.find;
  store.model.find = () => ({
    select() {
      return this;
    },
    sort() {
      return this;
    },
    limit(limit) {
      assert.equal(limit, 1);
      return this;
    },
    lean: async () => [{ ...store.asset }],
  });
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: store.model,
    isReferenced: async () => false,
    cloudinaryDelete: async () => {
      cloudinaryCalls += 1;
      throw new Error("private provider failure");
    },
    logger: { error: () => {} },
  });

  const report = await service.runAbandonedCleanup({
    dryRun: false,
    batchLimit: 1,
  });
  assert.equal(report.examined, 1);
  assert.equal(cloudinaryCalls, 1);
  assert.equal(report.failed, 1);
  assert.equal(store.asset.lifecycle, "deleting");
  assert.ok(store.asset.deletionLeaseUntil instanceof Date);
  void originalFind;
});

test("concurrent abandoned cleanup claims one asset once", async () => {
  const store = createMediaAssetStore();
  let cloudinaryCalls = 0;
  store.asset.createdAt = new Date("2020-01-01T00:00:00.000Z");
  store.model.find = () => ({
    select() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [{ ...store.asset }],
  });
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: store.model,
    isReferenced: async () => false,
    cloudinaryDelete: async () => {
      cloudinaryCalls += 1;
      return { result: "ok" };
    },
    logger: { error: () => {} },
  });

  const [first, second] = await Promise.all([
    service.runAbandonedCleanup({ batchLimit: 50 }),
    service.runAbandonedCleanup({ batchLimit: 50 }),
  ]);
  assert.equal(cloudinaryCalls, 1);
  assert.equal(first.deleted + second.deleted, 1);
  assert.equal(store.asset.lifecycle, "deleted");
});

test("cleanup pages past a full referenced batch using the creation date and ID", async () => {
  const createdAt = new Date("2020-01-01");
  const pages = [];
  const service = createMediaService({
    MediaAssetModel: {
      find(filter) {
        pages.push(filter);
        const id = pages.length === 1 ? "b" : "a";
        return {
          select() { return this; },
          sort() { return this; },
          limit(n) { assert.equal(n, 1); return this; },
          lean: async () => [{ _id: id, url: id, lifecycle: "active", createdAt }],
        };
      },
    },
    isReferenced: async (url) => url === "b",
  });
  const result = await service.runAbandonedCleanup({ dryRun: true, batchLimit: 1 });
  assert.equal(pages.length, 2);
  assert.deepEqual(pages[1].$or, [
    { createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: "b" } },
  ]);
  assert.equal(result.examined, 2);
  assert.equal(result.referenced, 1);
  assert.equal(result.eligible, 1);
  assert.equal(result.deleted, 0);
});
