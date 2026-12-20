import assert from "node:assert/strict";
import test from "node:test";
import {
  assertSafeTestReplicaSetUri,
  testReplicaSetConfig,
} from "./testReplicaSetDatabaseConfig.js";

test("replica-set tests are pinned to the dedicated loopback database", () => {
  assert.deepEqual(testReplicaSetConfig, {
    uri: "mongodb://127.0.0.1:27019/fitzone_step1273b_test?directConnection=true&replicaSet=fitzoneStep1273B",
    host: "127.0.0.1",
    port: 27019,
    databaseName: "fitzone_step1273b_test",
    replicaSet: "fitzoneStep1273B",
  });

  for (const uri of [
    "mongodb://example.com:27019/fitzone_step1273b_test?directConnection=true&replicaSet=fitzoneStep1273B",
    "mongodb://127.0.0.1:27018/fitzone_step1273b_test?directConnection=true&replicaSet=fitzoneStep1273B",
    "mongodb://127.0.0.1:27019/fitzone_step1273b_test?directConnection=true&replicaSet=production",
    "mongodb://127.0.0.1:27019/fitzone_step1273b_test?directConnection=true&replicaSet=fitzoneStep1273B&authSource=admin",
    "mongodb://user:password@127.0.0.1:27019/fitzone_step1273b_test?directConnection=true&replicaSet=fitzoneStep1273B",
  ]) {
    assert.throws(() => assertSafeTestReplicaSetUri(uri));
  }
});
