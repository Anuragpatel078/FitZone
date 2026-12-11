import assert from "node:assert/strict";
import test from "node:test";
import {
  validateRazorpayConfiguration,
} from "../config/env.js";

test("Razorpay key pair accepts both absent or valid server-only values", () => {
  assert.deepEqual(
    validateRazorpayConfiguration({
      keyId: null,
      keySecret: null,
      webhookSecret: null,
    }),
    []
  );
  assert.deepEqual(
    validateRazorpayConfiguration({
      keyId: "rzp_test_public",
      keySecret: "private-server-secret",
      webhookSecret: "webhook-secret-at-least-16",
    }),
    []
  );
});

test("Razorpay config rejects malformed and partial credentials without echoing values", () => {
  const errors = validateRazorpayConfiguration({
    keyId: "not-a-key-id",
    keySecret: "do-not-print-this",
    webhookSecret: "short",
  });

  assert.match(errors.join(" "), /valid Razorpay test or live key ID/i);
  assert.match(errors.join(" "), /RAZORPAY_WEBHOOK_SECRET/i);
  assert.equal(errors.join(" ").includes("do-not-print-this"), false);
  assert.match(
    validateRazorpayConfiguration({
      keyId: "rzp_live_public",
      keySecret: null,
      webhookSecret: null,
    }).join(" "),
    /must be configured together/i
  );
  assert.match(
    validateRazorpayConfiguration({
      keyId: null,
      keySecret: null,
      webhookSecret: "webhook-secret-at-least-16",
    }).join(" "),
    /webhook processing requires the Razorpay key pair/i
  );
});
