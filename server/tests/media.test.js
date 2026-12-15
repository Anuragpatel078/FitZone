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

test("replacement cleanup preserves still-referenced images and deletes only orphans", async () => {
  let referenced = true;
  let deleteCalls = 0;
  let registryDeletes = 0;
  const asset = {
    _id: assetId,
    provider: "cloudinary",
    publicId: "fitzone/test/images/shared",
  };
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: {
      findOne: async () => asset,
      deleteOne: async () => { registryDeletes += 1; },
    },
    isReferenced: async () => referenced,
    cloudinaryDelete: async () => {
      deleteCalls += 1;
      return { result: "ok" };
    },
    logger: { error: () => assert.fail("cleanup should succeed") },
  });

  await service.cleanupReplacedImages(["https://cdn.test/shared.webp"]);
  assert.equal(deleteCalls, 0);
  assert.equal(registryDeletes, 0);

  referenced = false;
  await service.cleanupReplacedImages(["https://cdn.test/shared.webp"]);
  assert.equal(deleteCalls, 1);
  assert.equal(registryDeletes, 1);
});

test("explicit deletion requires ownership and refuses referenced images", async () => {
  let cloudinaryDeleteCalls = 0;
  let referenced = true;
  const asset = {
    _id: assetId,
    provider: "cloudinary",
    publicId: "fitzone/test/images/member",
    url: "https://cdn.test/member.webp",
  };
  const service = createMediaService({
    storage: "cloudinary",
    MediaAssetModel: {
      findOne: async ({ owner }) => owner === userId ? asset : null,
      deleteOne: async () => {},
    },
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
