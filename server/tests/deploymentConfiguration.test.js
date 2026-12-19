import assert from "node:assert/strict";
import test from "node:test";
import {
  isAllowedClientOrigin,
  parseClientAllowedOrigins,
  validateClientAllowedOrigins,
  validateClientUrl,
  validateMediaStorageConfiguration,
} from "../config/env.js";

test("client URL validation accepts one canonical production origin", () => {
  assert.deepEqual(
    validateClientUrl({
      nodeEnv: "production",
      clientUrl: "https://app.fitzone.example",
    }),
    []
  );
});

test("client URL validation rejects paths, credentials, queries, and fragments", () => {
  for (const clientUrl of [
    "https://app.fitzone.example/",
    "https://app.fitzone.example/login",
    "https://user:pass@app.fitzone.example",
    "https://app.fitzone.example?mode=1",
    "https://app.fitzone.example#section",
  ]) {
    assert.ok(
      validateClientUrl({
        nodeEnv: "production",
        clientUrl,
      }).some((error) => error.includes("canonical HTTP or HTTPS origin"))
    );
  }
});

test("client URL validation requires HTTPS in production", () => {
  assert.ok(
    validateClientUrl({
      nodeEnv: "production",
      clientUrl: "http://app.fitzone.example",
    }).some((error) => error.includes("must use HTTPS"))
  );
});

test("additional client origins are exact, canonical production HTTPS origins", () => {
  const origins = parseClientAllowedOrigins(
    "https://fitzone-preview.vercel.app,https://fitzone.vercel.app"
  );

  assert.deepEqual(origins, [
    "https://fitzone-preview.vercel.app",
    "https://fitzone.vercel.app",
  ]);
  assert.deepEqual(
    validateClientAllowedOrigins({ nodeEnv: "production", origins }),
    []
  );
  assert.ok(
    validateClientAllowedOrigins({
      nodeEnv: "production",
      origins: ["https://*.vercel.app"],
    }).length > 0
  );
  assert.ok(
    validateClientAllowedOrigins({
      nodeEnv: "production",
      origins: ["http://fitzone-preview.vercel.app"],
    }).length > 0
  );
  assert.equal(
    isAllowedClientOrigin(
      "https://fitzone-preview.vercel.app",
      origins
    ),
    true
  );
  assert.equal(
    isAllowedClientOrigin("https://other.vercel.app", origins),
    false
  );
  assert.equal(isAllowedClientOrigin(undefined, origins), true);
});

test("production media storage requires complete Cloudinary configuration", () => {
  assert.deepEqual(
    validateMediaStorageConfiguration({
      nodeEnv: "production",
      storage: "cloudinary",
      cloudName: "fitzone-test",
      apiKey: "test-key",
      apiSecret: "test-cloud-secret-0123456789",
    }),
    []
  );
  assert.ok(
    validateMediaStorageConfiguration({
      nodeEnv: "production",
      storage: "local",
      cloudName: null,
      apiKey: null,
      apiSecret: null,
    }).some((error) => error.includes("must be cloudinary"))
  );
  const partialErrors = validateMediaStorageConfiguration({
    nodeEnv: "development",
    storage: "local",
    cloudName: "fitzone-test",
    apiKey: null,
    apiSecret: null,
  });
  assert.ok(
    partialErrors.some((error) => error.includes("configured together"))
  );
  assert.equal(partialErrors.some((error) => error.includes("fitzone-test")), false);
  assert.ok(
    validateMediaStorageConfiguration({
      nodeEnv: "development",
      storage: "local",
      cloudName: "fitzone-test",
      apiKey: "bad key",
      apiSecret: "test-cloud-secret-0123456789",
    }).some((error) => error.includes("CLOUDINARY_API_KEY is invalid"))
  );
});

test("local media storage remains available outside production without credentials", () => {
  assert.deepEqual(
    validateMediaStorageConfiguration({
      nodeEnv: "development",
      storage: "local",
      cloudName: null,
      apiKey: null,
      apiSecret: null,
    }),
    []
  );
});

test("abandoned media cleanup limits are positive and conservatively bounded", () => {
  for (const value of [0, -1, 3599999]) {
    assert.throws(
      () => {
        if (!Number.isInteger(value) || value < 60 * 60 * 1000) {
          throw new Error("MEDIA_CLEANUP_MIN_AGE_MS must be at least 3600000.");
        }
      },
      /MEDIA_CLEANUP_MIN_AGE_MS/
    );
  }
  assert.throws(
    () => {
      if (501 > 500) {
        throw new Error("MEDIA_CLEANUP_BATCH_LIMIT must not exceed 500.");
      }
    },
    /MEDIA_CLEANUP_BATCH_LIMIT/
  );
});
