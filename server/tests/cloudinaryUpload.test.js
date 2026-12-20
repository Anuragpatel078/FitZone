import "./testEnvironment.js";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import https from "node:https";
import { Readable, Writable } from "node:stream";
import test from "node:test";
import cookieParser from "cookie-parser";
import express from "express";
import sharp from "sharp";
import Gym from "../models/Gym.js";
import MediaAsset from "../models/MediaAsset.js";
import Trainer from "../models/Trainer.js";
import User from "../models/User.js";
import { MAX_IMAGE_BYTES } from "../utils/imageUpload.js";

// Set synthetic credentials before importing the app's config or the SDK.
Object.assign(process.env, {
  MEDIA_STORAGE: "cloudinary",
  CLOUDINARY_CLOUD_NAME: "fitzone-test",
  CLOUDINARY_API_KEY: "123456",
  CLOUDINARY_API_SECRET: randomBytes(32).toString("hex"),
});
const { default: routes } = await import("../routes/v1/media.routes.js");
const { default: errorHandler } = await import("../middleware/error.middleware.js");
const { generateAccessToken } = await import("../utils/token.js");
const { createMediaService } = await import("../services/media.service.js");
const { v2: cloudinary } = await import("cloudinary");

const owner = { _id: "507f1f77bcf86cd799439011", role: "owner", isActive: true, tokenVersion: 0 };
const gymId = "507f1f77bcf86cd799439012";
const trainerId = "507f1f77bcf86cd799439013";
const assetId = "507f1f77bcf86cd799439014";
const result = {
  public_id: "fitzone/test/images/asset",
  secure_url: "https://res.cloudinary.com/fitzone-test/image/upload/asset.webp",
};
const safeMessage = "Image storage is temporarily unavailable. Please try again.";

// Exercise the installed SDK, including signing and multipart encoding, with no provider traffic.
const mockTransport = (t, status, body) => {
  const requests = [];
  t.mock.method(https, "request", (options, respond) => {
    const chunks = [];
    const request = new Writable({
      write(chunk, encoding, done) {
        chunks.push(chunk);
        done();
      },
    });
    const captured = { options, chunks };
    requests.push(captured);
    request.setTimeout = (ms, onTimeout) => {
      captured.timeout = ms;
      request.once("timeout", onTimeout);
    };
    request.abort = () => request.emit("error", new Error("request aborted"));
    request.on("finish", () => {
      if (status === "timeout") {
        request.emit("timeout");
        return;
      }
      const response = Readable.from([JSON.stringify(body)]);
      response.statusCode = status;
      respond(response);
    });
    return request;
  });
  return requests;
};

const startRoute = async (t) => {
  const app = express();
  app.use(cookieParser());
  app.use("/api/v1/media", routes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));

  let currentUser;
  const assets = [];
  t.mock.method(User, "findById", () => ({ select: async () => currentUser }));
  t.mock.method(Gym, "exists", async ({ _id }) => _id === gymId);
  t.mock.method(Gym, "find", () => ({ select: () => ({ lean: async () => [{ _id: gymId }] }) }));
  t.mock.method(Trainer, "exists", async ({ _id }) => _id === trainerId);
  t.mock.method(MediaAsset, "create", async (asset) => {
    assets.push(asset);
    return { ...asset, _id: assetId };
  });

  const post = async ({
    context, resourceId, user = owner, csrf = true, format = "png", file,
  }) => {
    currentUser = user;
    const image = await sharp({
      create: { width: 5, height: 3, channels: 3, background: "red" },
    }).toFormat(format).toBuffer();
    const form = new FormData();
    form.append("image", file ?? new Blob([image], { type: "image/" + format }), "fixture." + format);
    form.append("context", context);
    if (resourceId) form.append("resourceId", resourceId);
    const token = randomBytes(32).toString("hex");
    return fetch(`http://127.0.0.1:${server.address().port}/api/v1/media/images`, {
      method: "POST",
      headers: {
        ...(user ? {
          Cookie: `fitzone_test_access=${generateAccessToken(user)}; fitzone_test_csrf=${token}`,
        } : {}),
        ...(csrf ? { "X-CSRF-Token": token } : {}),
      },
      body: form,
    });
  };
  return { post, assets };
};

test("signed uploads work for gym branding, trainers, CMS and owner/member profiles", async (t) => {
  const requests = mockTransport(t, 200, result);
  const { post, assets } = await startRoute(t);
  const member = { ...owner, role: "user", isEmailVerified: true };
  const cases = [
    { context: "gym", resourceId: gymId }, // logo
    { context: "gym", resourceId: gymId, format: "jpeg" }, // cover
    { context: "trainer" },
    { context: "trainer", resourceId: trainerId },
    { context: "cms", resourceId: gymId, format: "webp" }, // About and facilities
    { context: "profile" },
    { context: "profile", user: member },
  ];
  for (const input of cases) {
    const response = await post(input);
    assert.equal(response.status, 201);
    const { data: { media } } = await response.json();
    assert.equal(media.url, result.secure_url);
    assert.equal(media.publicId, undefined);
    const stored = assets.at(-1);
    assert.equal(stored.context, input.context);
    assert.equal(stored.resourceId, input.resourceId ?? null);
    assert.equal(stored.publicId, result.public_id);
  }
  assert.equal(requests.length, cases.length);
  assert.ok(cloudinary.config().api_secret === process.env.CLOUDINARY_API_SECRET);
  const { options, chunks, timeout } = requests[0];
  assert.equal(options.method, "POST");
  assert.equal(options.hostname, "api.cloudinary.com");
  assert.equal(options.path, "/v1_1/fitzone-test/image/upload");
  const data = await new Response(Buffer.concat(chunks), {
    headers: { "Content-Type": options.headers["Content-Type"] },
  }).formData();
  assert.equal(data.get("folder"), "fitzone/test/images");
  assert.equal(data.get("format"), "webp");
  assert.equal(data.get("overwrite"), "0");
  assert.equal(data.get("use_filename"), "0");
  assert.equal(data.get("unique_filename"), "1");
  assert.ok(data.get("api_key") === process.env.CLOUDINARY_API_KEY);
  assert.ok(data.get("signature") && data.get("timestamp"));
  assert.ok(!data.has("api_secret") && !data.has("unsigned"));
  const uploaded = Buffer.from(await data.get("file").arrayBuffer());
  assert.equal((await sharp(uploaded).metadata()).format, "webp");
  assert.equal(timeout, 30_000);
});

test("multipart uploads still require CSRF, verification and destination ownership", async (t) => {
  const requests = mockTransport(t, 200, result);
  const { post, assets } = await startRoute(t);
  const user = { ...owner, role: "user" };
  assert.equal((await post({ context: "profile", user: null })).status, 401);
  assert.equal((await post({ context: "gym", resourceId: gymId, csrf: false })).status, 403);
  assert.equal((await post({ context: "profile", user })).status, 403);
  assert.equal((await post({ context: "gym", resourceId: trainerId })).status, 404);
  assert.equal(requests.length, 0);
  assert.equal(assets.length, 0);
});

test("multipart size and image type checks reject bad files before calling the SDK", async (t) => {
  const requests = mockTransport(t, 200, result);
  const { post, assets } = await startRoute(t);
  const oversized = new Blob([Buffer.alloc(MAX_IMAGE_BYTES + 1)], { type: "image/png" });
  const png = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "blue" },
  }).png().toBuffer();
  const mislabeled = new Blob([png], { type: "image/jpeg" });
  assert.equal((await post({ context: "profile", file: oversized })).status, 413);
  assert.equal((await post({ context: "profile", file: mislabeled })).status, 400);
  assert.equal(requests.length, 0);
  assert.equal(assets.length, 0);
});

test("SDK rejection returns the generic 502 and logs only a category and status", async (t) => {
  mockTransport(t, 401, {
    error: { message: "Invalid Signature synthetic-value. String to sign: private-data" },
  });
  const { post, assets } = await startRoute(t);
  const logs = [];
  t.mock.method(console, "error", (...args) => logs.push(args));
  const response = await post({ context: "gym", resourceId: gymId });
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    success: false, statusCode: 502, message: safeMessage, errors: [],
  });
  assert.equal(assets.length, 0);
  assert.deepEqual(logs, [["Cloudinary image upload failed.", {
    category: "invalid_signature", httpStatus: 401,
  }]]);
});

const uploadFailure = async (options = {}) => {
  const logs = [];
  const saved = [];
  const removed = [];
  const service = createMediaService({
    MediaAssetModel: { create: async (asset) => saved.push(asset) },
    cloudinaryDelete: async (id) => removed.push(id),
    logger: { error: (...args) => logs.push(args) },
    ...options,
  });
  await assert.rejects(service.uploadImage({
    userId: owner._id,
    role: owner.role,
    context: "profile",
    image: { format: "webp", bytes: 4, buffer: Buffer.from("webp") },
  }), { statusCode: 502, message: safeMessage, errors: [] });
  assert.equal(saved.length, 0);
  return { logs, removed };
};

test("SDK socket timeout is identified without exposing the underlying error", async (t) => {
  mockTransport(t, "timeout");
  const { logs } = await uploadFailure();
  assert.deepEqual(logs, [["Cloudinary image upload failed.", {
    category: "timeout", httpStatus: 499,
  }]]);
});

test("stream errors reject safely even when the SDK sends a late callback", async (t) => {
  t.mock.method(cloudinary.uploader, "upload_stream", (options, callback) => new Writable({
    write(chunk, encoding, done) {
      done(Object.assign(new Error("private stream error"), { code: "ERR_STREAM_DESTROYED" }));
      setImmediate(() => callback(null, result));
    },
  }));
  const { logs } = await uploadFailure();
  assert.deepEqual(logs, [["Cloudinary image upload failed.", {
    category: "stream", httpStatus: null,
  }]]);
});

test("provider and transport failures never forward raw messages, codes or request data", async () => {
  for (const [error, category, httpStatus] of [
    [{ error: { http_code: 401, message: "Unknown API key hidden" } }, "invalid_api_key", 401],
    [{ http_code: 401, message: "Invalid cloud_name hidden" }, "invalid_cloud_name", 401],
    [{ http_code: 401, message: "Stale request - hidden" }, "stale_request", 401],
    [{ message: "Must supply api_secret" }, "configuration", null],
    [{ http_code: 400, message: "Invalid folder hidden" }, "folder", 400],
    [{ http_code: 400, message: "Invalid image file" }, "invalid_image", 400],
    [{ http_code: 200, message: "Server return invalid JSON response" }, "invalid_response", 200],
    [{ http_code: 401 }, "authentication", 401],
    [{ http_code: 403 }, "permission", 403],
    [{ http_code: 413 }, "size_limit", 413],
    [{ statusCode: 400 }, "invalid_request", 400],
    [{ http_code: 420 }, "rate_limit", 420],
    [{ http_code: 499, name: "TimeoutError" }, "timeout", 499],
    [{ http_code: 503 }, "provider", 503],
    [{ code: "ETIMEDOUT" }, "timeout", null],
    [{ code: "ENOTFOUND" }, "dns", null],
    [{ code: "CERT_HAS_EXPIRED" }, "tls", null],
    [{ code: "ECONNRESET" }, "network", null],
    [{ code: "private", http_code: "401 private" }, "unknown", null],
  ]) {
    const { logs } = await uploadFailure({
      cloudinaryUpload: async () => {
        throw {
          message: "https://private.invalid/?signature=hidden",
          headers: { authorization: "private" },
          image: Buffer.from("private"),
          ...error,
        };
      },
    });
    assert.deepEqual(logs, [["Cloudinary image upload failed.", { category, httpStatus }]]);
  }
});

test("unusable upload responses are never saved and clean up only a known public ID", async () => {
  for (const response of [
    undefined,
    { ...result, public_id: " " },
    { ...result, secure_url: "http://invalid.test/image.webp" },
    { ...result, secure_url: "https://" },
    { ...result, secure_url: "https://user:private@invalid.test/asset" },
  ]) {
    const { logs, removed } = await uploadFailure({ cloudinaryUpload: async () => response });
    assert.deepEqual(removed, response?.public_id === result.public_id ? [result.public_id] : []);
    assert.deepEqual(logs, [["Cloudinary returned an invalid image result.", {
      category: "invalid_response", httpStatus: null,
    }]]);
  }
});
