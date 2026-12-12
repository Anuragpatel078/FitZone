import assert from "node:assert/strict";
import test from "node:test";
import { validateRateLimitConfiguration } from "../config/env.js";

const validProductionConfig = {
  nodeEnv: "production",
  store: "redis",
  redisUrl: "rediss://cache.example.test:6380/0",
  redisUsername: null,
  redisPassword: "a".repeat(32),
  connectTimeoutMs: 5000,
};

test("production rate limiting requires authenticated Redis", () => {
  assert.deepEqual(
    validateRateLimitConfiguration(validProductionConfig),
    []
  );
  assert.ok(
    validateRateLimitConfiguration({
      ...validProductionConfig,
      store: "memory",
    }).some((error) => error.includes("must be redis in production"))
  );
  assert.ok(
    validateRateLimitConfiguration({
      ...validProductionConfig,
      redisPassword: "",
    }).some((error) => error.includes("REDIS_PASSWORD is required"))
  );
  assert.ok(
    validateRateLimitConfiguration({
      ...validProductionConfig,
      redisPassword: "short",
    }).some((error) => error.includes("at least 32 characters"))
  );
});

test("Redis URLs reject credentials and invalid database indexes without echoing values", () => {
  const credentials = "redis://user:private-password@cache.test:6379/0";
  const errors = validateRateLimitConfiguration({
    ...validProductionConfig,
    redisUrl: credentials,
  });

  assert.ok(errors.some((error) => error.includes("without embedded credentials")));
  assert.equal(errors.join(" ").includes("private-password"), false);
  assert.ok(
    validateRateLimitConfiguration({
      ...validProductionConfig,
      redisUrl: "redis://cache.test:6379/999999999999999999999999",
    }).length > 0
  );
});

test("memory mode remains valid for development and test", () => {
  for (const nodeEnv of ["development", "test"]) {
    assert.deepEqual(
      validateRateLimitConfiguration({
        nodeEnv,
        store: "memory",
        redisUrl: null,
        redisUsername: null,
        redisPassword: null,
        connectTimeoutMs: 5000,
      }),
      []
    );
  }
});
