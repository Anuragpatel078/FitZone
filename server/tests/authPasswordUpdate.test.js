import assert from "node:assert/strict";
import test from "node:test";
import { buildPasswordSecurityUpdate } from "../controllers/auth.controller.js";

test("successful password reset/change clears login lock and revokes existing tokens", () => {
  assert.deepEqual(buildPasswordSecurityUpdate("hashed-password"), {
    $set: {
      password: "hashed-password",
      failedLoginAttempts: 0,
    },
    $unset: {
      passwordResetTokenHash: 1,
      passwordResetExpiresAt: 1,
      lockUntil: 1,
    },
    $inc: {
      tokenVersion: 1,
    },
  });
});
