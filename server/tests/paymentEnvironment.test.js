import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidJwtDuration,
  validateEmailConfiguration,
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

test("email configuration permits missing credentials and valid sender values", () => {
  assert.deepEqual(
    validateEmailConfiguration({
      apiKey: null,
      from: null,
      replyTo: null,
    }),
    []
  );
  assert.deepEqual(
    validateEmailConfiguration({
      apiKey: null,
      from: "FITZONE <no-reply@example.com>",
      replyTo: null,
    }),
    []
  );
  assert.deepEqual(
    validateEmailConfiguration({
      apiKey: "re_test_example123",
      from: null,
      replyTo: null,
    }),
    []
  );
  assert.deepEqual(
    validateEmailConfiguration({
      apiKey: "re_test_example123",
      from: "FITZONE <no-reply@example.com>",
      replyTo: "support@example.com",
      contactRecipient: "owner@example.com",
    }),
    []
  );
});

test("email configuration rejects malformed values without echoing credentials", () => {
  const secretMarker = "not-a-valid-resend-secret";
  const errors = validateEmailConfiguration({
    apiKey: secretMarker,
    from: "FITZONE <no-reply@example.com>\r\nBcc: attacker@example.com",
    replyTo: "support@example.com\r\nBcc: attacker@example.com",
  });

  assert.match(errors.join(" "), /valid Resend API key/i);
  assert.match(errors.join(" "), /EMAIL_FROM.*valid sender email address/i);
  assert.match(errors.join(" "), /EMAIL_REPLY_TO.*valid reply-to email address/i);
  assert.equal(errors.join(" ").includes(secretMarker), false);

  const malformedHeaders = validateEmailConfiguration({
    apiKey: null,
    from: "FITZONE <no-reply@example.com",
    replyTo: "support@example.com>",
  });
  assert.match(malformedHeaders.join(" "), /EMAIL_FROM.*valid sender email address/i);
  assert.match(malformedHeaders.join(" "), /EMAIL_REPLY_TO.*valid reply-to email address/i);
});

test("contact recipient configuration is server-only and required with Resend", () => {
  assert.deepEqual(
    validateEmailConfiguration({
      apiKey: "re_test_example123",
      from: "FITZONE <no-reply@example.com>",
      replyTo: null,
      contactRecipient: "owner@example.com",
    }),
    []
  );

  const errors = validateEmailConfiguration({
    apiKey: "re_test_example123",
    from: "FITZONE <no-reply@example.com>",
    replyTo: null,
    contactRecipient: "owner@example.com\r\nBcc: attacker@example.com",
  });
  assert.match(errors.join(" "), /CONTACT_RECIPIENT_EMAIL.*valid/i);
});

test("JWT durations require explicit units and a representable positive lifetime", () => {
  for (const invalid of ["60", 60, "", "0", "0s", "0d", "-1m", "1.2m", "1hr", "5 m", "9".repeat(24) + "d"]) {
    assert.equal(isValidJwtDuration(invalid), false);
  }
  for (const valid of ["1s", "15m", "1h", "7d", "2H"]) assert.ok(isValidJwtDuration(valid));
});

test("Resend requires a key, a safe sender and a recipient", () => {
  const config = { provider: "resend", apiKey: "re_dummy", from: "Gym <gym@example.test>", contactRecipient: "owner@example.test" };
  assert.deepEqual(validateEmailConfiguration(config), []);
  for (const field of ["from", "contactRecipient", "apiKey"]) {
    assert.ok(validateEmailConfiguration({ ...config, [field]: " " }).length);
  }
  for (const from of ["invalid", "gym@example.test\r\n", "A <gym@example.test>\nBcc: a@example.test"]) {
    assert.match(validateEmailConfiguration({ ...config, from }).join(" "), /EMAIL_FROM/);
  }
});
