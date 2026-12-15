import assert from "node:assert/strict";
import test from "node:test";
import env from "../config/env.js";
import { requireCsrfToken } from "../middleware/csrf.middleware.js";

const csrfToken = "a".repeat(64);

const validateToken = (headerToken) => {
  let receivedError;
  const request = {
    cookies: {
      [env.COOKIE_NAME]: "authenticated-session",
      [env.CSRF_COOKIE_NAME]: csrfToken,
    },
    get: (name) =>
      name === "X-CSRF-Token" ? headerToken : undefined,
  };

  requireCsrfToken(request, {}, (error) => {
    receivedError = error;
  });

  return receivedError;
};

test("CSRF validation accepts matching generated tokens", () => {
  assert.equal(validateToken(csrfToken), undefined);
});

test("CSRF validation rejects malformed and Unicode tokens with 403", () => {
  for (const headerToken of [
    "é".repeat(64),
    "g".repeat(64),
    "b".repeat(64),
  ]) {
    assert.equal(validateToken(headerToken)?.statusCode, 403);
  }
});
