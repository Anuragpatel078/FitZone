import assert from "node:assert/strict";
import test from "node:test";
import {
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
