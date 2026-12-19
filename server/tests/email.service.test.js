import assert from "node:assert/strict";
import test from "node:test";
import {
  createEmailService,
  getEmailDeliveryStatus,
} from "../services/email.service.js";

const createConfiguredService = (overrides = {}) =>
  createEmailService({
    provider: "resend",
    apiKey: "re_test_only_key",
    from: "FITZONE <no-reply@example.test>",
    replyTo: "FITZONE Support <support@example.test>",
    clientUrl: "https://fitzone.example.test",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ id: "email-id" }),
    }),
    ...overrides,
  });

test("email delivery is unavailable when Resend credentials are not configured", async () => {
  const fetchCalls = [];
  const missingProviderService = createEmailService({
    provider: "none",
    apiKey: null,
    from: null,
    clientUrl: "https://fitzone.example.test",
    fetchImpl: async (...args) => fetchCalls.push(args),
  });
  const missingKeyService = createEmailService({
    provider: "resend",
    apiKey: null,
    from: "FITZONE <no-reply@example.test>",
    clientUrl: "https://fitzone.example.test",
    fetchImpl: async (...args) => fetchCalls.push(args),
  });
  const missingSenderService = createEmailService({
    provider: "resend",
    apiKey: "re_test_only_key",
    from: null,
    clientUrl: "https://fitzone.example.test",
    fetchImpl: async (...args) => fetchCalls.push(args),
  });
  const missingReplyToService = createEmailService({
    provider: "resend",
    apiKey: "re_test_only_key",
    from: "FITZONE <no-reply@example.test>",
    clientUrl: "https://fitzone.example.test",
    fetchImpl: async (...args) => fetchCalls.push(args),
  });

  assert.ok(
    ["configured", "unavailable"].includes(getEmailDeliveryStatus())
  );
  assert.equal(missingProviderService.getStatus(), "unavailable");
  assert.equal(missingKeyService.getStatus(), "unavailable");
  assert.equal(missingSenderService.getStatus(), "unavailable");
  assert.equal(missingReplyToService.getStatus(), "configured");
  assert.deepEqual(
    await missingProviderService.sendVerificationEmail({
      email: "member@example.test",
      verificationToken: "verification-token",
    }),
    { status: "unavailable", delivered: false }
  );
  assert.equal(fetchCalls.length, 0);
});

test("verification, resend, and reset messages use expected frontend URLs and alternatives", async () => {
  const requests = [];
  const service = createConfiguredService({
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        json: async () => ({ id: "email-id" }),
      };
    },
  });

  assert.equal(service.getStatus(), "configured");
  assert.deepEqual(
    await service.sendVerificationEmail({
      email: "member@example.test",
      verificationToken: "verification-token",
    }),
    { status: "sent", delivered: true }
  );
  assert.deepEqual(
    await service.sendVerificationResendEmail({
      email: "member@example.test",
      verificationToken: "resend-token",
    }),
    { status: "sent", delivered: true }
  );
  assert.deepEqual(
    await service.sendPasswordResetEmail({
      email: "member@example.test",
      resetToken: "reset-token",
    }),
    { status: "sent", delivered: true }
  );

  assert.equal(requests.length, 3);
  for (const { url, options } of requests) {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer re_test_only_key");
    assert.equal(options.headers["Content-Type"], "application/json");
    const message = JSON.parse(options.body);
    assert.deepEqual(message.to, ["member@example.test"]);
    assert.equal(message.from, "FITZONE <no-reply@example.test>");
    assert.equal(message.reply_to, "FITZONE Support <support@example.test>");
    assert.ok(message.html.includes("<!doctype html>"));
    assert.ok(message.html.includes("@media"));
    assert.ok(message.text.length > 0);
  }

  const verificationMessage = JSON.parse(requests[0].options.body);
  const verificationUrl =
    "https://fitzone.example.test/verify-email?token=verification-token";
  assert.equal(verificationMessage.subject, "Verify your FITZONE email address");
  assert.ok(verificationMessage.html.includes(verificationUrl));
  assert.ok(verificationMessage.text.includes(verificationUrl));
  assert.ok(verificationMessage.text.includes("24 hours"));

  const resendMessage = JSON.parse(requests[1].options.body);
  const resendUrl =
    "https://fitzone.example.test/verify-email?token=resend-token";
  assert.equal(resendMessage.subject, "Your FITZONE verification link");
  assert.ok(resendMessage.html.includes(resendUrl));
  assert.ok(resendMessage.text.includes(resendUrl));
  assert.ok(resendMessage.text.includes("24 hours"));

  const resetMessage = JSON.parse(requests[2].options.body);
  const resetUrl =
    "https://fitzone.example.test/reset-password?token=reset-token";
  assert.equal(resetMessage.subject, "Reset your FITZONE password");
  assert.ok(resetMessage.html.includes(resetUrl));
  assert.ok(resetMessage.text.includes(resetUrl));
  assert.ok(resetMessage.text.includes("15 minutes"));
});

test("reply-to is omitted when it is not configured", async () => {
  let requestBody;
  const service = createConfiguredService({
    replyTo: null,
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return { ok: true, json: async () => ({ id: "email-id" }) };
    },
  });

  await service.sendVerificationEmail({
    email: "member@example.test",
    verificationToken: "verification-token",
  });

  assert.equal(Object.hasOwn(requestBody, "reply_to"), false);
});

test("provider errors and non-success responses fail safely without exposing provider details", async (t) => {
  const errorLog = t.mock.method(console, "error", () => {});
  const failedResponseService = createConfiguredService({
    fetchImpl: async () => ({
      ok: false,
      status: 401,
      text: async () => "private provider response",
    }),
  });
  const rejectedRequestService = createConfiguredService({
    fetchImpl: async () => {
      throw new Error("private provider response");
    },
  });

  for (const service of [failedResponseService, rejectedRequestService]) {
    assert.deepEqual(
      await service.sendPasswordResetEmail({
        email: "member@example.test",
        resetToken: "reset-token",
      }),
      { status: "failed", delivered: false }
    );
  }
  assert.equal(errorLog.mock.calls.length, 2);
  assert.ok(
    errorLog.mock.calls.every(
      (call) =>
        call.arguments[0] === "Resend email provider request failed."
    )
  );
});

test("provider requests time out and abort without returning error details", async (t) => {
  const errorLog = t.mock.method(console, "error", () => {});
  let wasAborted = false;
  const service = createConfiguredService({
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => {
        wasAborted = true;
        reject(new Error("request aborted"));
      }, { once: true });
    }),
  });

  assert.deepEqual(
    await service.sendVerificationEmail({
      email: "member@example.test",
      verificationToken: "verification-token",
    }),
    { status: "failed", delivered: false }
  );
  assert.equal(wasAborted, true);
  assert.equal(errorLog.mock.calls.length, 1);
});

test("provider response-body timeouts are reported as failed sends", async (t) => {
  const errorLog = t.mock.method(console, "error", () => {});
  const service = createConfiguredService({
    timeoutMs: 5,
    fetchImpl: async () => ({
      ok: true,
      json: () => new Promise(() => {}),
    }),
  });

  assert.deepEqual(
    await service.sendPasswordResetEmail({
      email: "member@example.test",
      resetToken: "reset-token",
    }),
    { status: "failed", delivered: false }
  );
  assert.equal(errorLog.mock.calls.length, 1);
});

test("contact messages use only the configured recipient and escaped HTML", async () => {
  let requestBody;
  const service = createConfiguredService({
    contactRecipient: "owner@example.test",
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({ id: "contact-email-id" }),
      };
    },
  });

  assert.deepEqual(
    await service.sendContactMessage({
      name: "Aarav & Co",
      email: "aarav@example.test",
      phone: "+91 98765 43210",
      subject: "Membership inquiry",
      message: "Please call <b>me</b>.",
    }),
    { status: "sent", delivered: true }
  );

  assert.deepEqual(requestBody.to, ["owner@example.test"]);
  assert.equal(requestBody.reply_to, "aarav@example.test");
  assert.equal(requestBody.subject, "[FITZONE Contact] Membership inquiry");
  assert.ok(requestBody.html.includes("Aarav &amp; Co"));
  assert.ok(requestBody.html.includes("&lt;b&gt;me&lt;/b&gt;"));
  assert.ok(requestBody.text.includes("Please call <b>me</b>."));
});
