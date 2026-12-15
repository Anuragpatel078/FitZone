import assert from "node:assert/strict";
import test from "node:test";
import { createDatabaseConnector } from "../config/db.js";

test("Mongo startup failures are logged safely and rethrown for cleanup", async () => {
  const secretLikeMessage = "connection failed with a hidden credential";
  const connectionError = Object.assign(new Error(secretLikeMessage), {
    name: "MongoNetworkError",
  });
  const logEntries = [];
  const connectDB = createDatabaseConnector({
    connect: async () => {
      throw connectionError;
    },
    logger: {
      log: (...args) => logEntries.push(args),
      error: (...args) => logEntries.push(args),
    },
  });

  await assert.rejects(connectDB(), (error) => error === connectionError);
  assert.deepEqual(logEntries, [
    ["MongoDB Connection Failed:", "MongoNetworkError"],
  ]);
  assert.equal(JSON.stringify(logEntries).includes(secretLikeMessage), false);
});
