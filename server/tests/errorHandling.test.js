import assert from "node:assert/strict";
import test from "node:test";
import notFoundMiddleware from "../middleware/notFound.middleware.js";

test("unknown routes do not echo query-string secrets", () => {
  let receivedError;

  notFoundMiddleware(
    { originalUrl: "/unknown?resetToken=private-value" },
    {},
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedError.statusCode, 404);
  assert.equal(receivedError.message, "Route not found.");
  assert.doesNotMatch(receivedError.message, /private-value/);
});
