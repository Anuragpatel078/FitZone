import assert from "node:assert/strict";
import test from "node:test";
import {
  assertSafeTestMongoUri,
  testMongoConfig,
  TEST_MONGODB_URI,
} from "./integration/testDatabaseConfig.js";

test("test Mongo configuration is fixed to the loopback integration database", () => {
  assert.equal(TEST_MONGODB_URI, "mongodb://127.0.0.1:27018/fitzone_step1248_test");
  assert.deepEqual(testMongoConfig, {
    uri: TEST_MONGODB_URI,
    host: "127.0.0.1",
    port: 27018,
    databaseName: "fitzone_step1248_test",
  });
});

test("test Mongo configuration ignores normal database environment variables", () => {
  const previousUri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "mongodb+srv://example.invalid/production";

  try {
    assert.equal(testMongoConfig.uri, TEST_MONGODB_URI);
  } finally {
    if (previousUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = previousUri;
    }
  }
});

test("test Mongo guard rejects remote hosts, wrong ports, and non-test databases", () => {
  assert.throws(
    () => assertSafeTestMongoUri(
      "mongodb://example.invalid:27018/fitzone_step1248_test"
    ),
    /Refusing MongoDB integration tests/
  );
  assert.throws(
    () => assertSafeTestMongoUri(
      "mongodb://127.0.0.1:27017/fitzone_step1248_test"
    ),
    /Refusing MongoDB integration tests/
  );
  assert.throws(
    () => assertSafeTestMongoUri(
      "mongodb://127.0.0.1:27018/fitzone_production"
    ),
    /Refusing MongoDB integration tests/
  );
  assert.throws(
    () => assertSafeTestMongoUri(
      "mongodb+srv://127.0.0.1/fitzone_step1248_test"
    ),
    /Refusing MongoDB integration tests/
  );
});

test("test Mongo guard rejects embedded credentials and URI options", () => {
  assert.throws(
    () => assertSafeTestMongoUri(
      "mongodb://user:password@127.0.0.1:27018/fitzone_step1248_test"
    ),
    /Refusing MongoDB integration tests/
  );
  assert.throws(
    () => assertSafeTestMongoUri(
      "mongodb://127.0.0.1:27018/fitzone_step1248_test?replicaSet=prod"
    ),
    /Refusing MongoDB integration tests/
  );
});
