import env from "../config/env.js";
import {
  createContactEmail,
  createPasswordResetEmail,
  createVerificationEmail,
  createVerificationResendEmail,
} from "./emailTemplates.js";

const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_TIMEOUT_MS = 8000;

const reportProviderFailure = () => {
  console.error("Resend email provider request failed.");
};

const buildFrontendUrl = (clientUrl, path, token) => {
  const url = new URL(path, clientUrl);
  url.searchParams.set("token", token);
  return url.toString();
};

export const createEmailService = ({
  provider,
  apiKey,
  from,
  replyTo,
  clientUrl,
  contactRecipient,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) => {
  const isConfigured =
    provider === "resend"
    && typeof apiKey === "string"
    && apiKey.length > 0
    && typeof from === "string"
    && from.length > 0
    && typeof clientUrl === "string"
    && typeof fetchImpl === "function";

  const getStatus = () => (
    isConfigured ? "configured" : "unavailable"
  );

  const send = async ({
    email,
    subject,
    html,
    text,
    replyToAddress = replyTo,
  }) => {
    if (!isConfigured) {
      return { status: "unavailable", delivered: false };
    }

    if (
      typeof email !== "string"
      || !email.trim()
      || typeof subject !== "string"
      || typeof html !== "string"
      || typeof text !== "string"
    ) {
      return { status: "failed", delivered: false };
    }

    const controller = new AbortController();
    let timeout;

    try {
      const timeoutPromise = new Promise((resolve, reject) => {
        timeout = setTimeout(() => {
          controller.abort();
          reject(new Error("Email provider request timed out."));
        }, timeoutMs);
      });
      const request = fetchImpl(RESEND_EMAILS_ENDPOINT, {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email.trim()],
          ...(replyToAddress ? { reply_to: replyToAddress } : {}),
          subject,
          html,
          text,
        }),
        signal: controller.signal,
      });
      const response = await Promise.race([
        request,
        timeoutPromise,
      ]);

      if (!response.ok) {
        controller.abort();
        reportProviderFailure();
        return { status: "failed", delivered: false };
      }

      const providerResponse = await Promise.race([
        response.json(),
        timeoutPromise,
      ]);
      if (
        !providerResponse
        || typeof providerResponse.id !== "string"
        || !providerResponse.id
      ) {
        reportProviderFailure();
        return { status: "failed", delivered: false };
      }

      return { status: "sent", delivered: true };
    } catch {
      reportProviderFailure();
      return { status: "failed", delivered: false };
    } finally {
      clearTimeout(timeout);
    }
  };

  return Object.freeze({
    getStatus,
    sendVerificationEmail: async ({ email, verificationToken }) => {
      if (typeof verificationToken !== "string" || !verificationToken) {
        return { status: "failed", delivered: false };
      }

      const verificationUrl = buildFrontendUrl(
        clientUrl,
        "/verify-email",
        verificationToken
      );
      return send({
        email,
        ...createVerificationEmail({ verificationUrl }),
      });
    },
    sendVerificationResendEmail: async ({ email, verificationToken }) => {
      if (typeof verificationToken !== "string" || !verificationToken) {
        return { status: "failed", delivered: false };
      }

      const verificationUrl = buildFrontendUrl(
        clientUrl,
        "/verify-email",
        verificationToken
      );
      return send({
        email,
        ...createVerificationResendEmail({ verificationUrl }),
      });
    },
    sendPasswordResetEmail: async ({ email, resetToken }) => {
      if (typeof resetToken !== "string" || !resetToken) {
        return { status: "failed", delivered: false };
      }

      const resetUrl = buildFrontendUrl(
        clientUrl,
        "/reset-password",
        resetToken
      );
      return send({
        email,
        ...createPasswordResetEmail({ resetUrl }),
      });
    },
    sendContactMessage: async ({
      name,
      email,
      phone,
      subject,
      message,
    }) => {
      if (
        typeof contactRecipient !== "string"
        || !contactRecipient
        || typeof name !== "string"
        || typeof email !== "string"
        || typeof subject !== "string"
        || typeof message !== "string"
      ) {
        return { status: "unavailable", delivered: false };
      }

      return send({
        email: contactRecipient,
        replyToAddress: email,
        ...createContactEmail({ name, email, phone, subject, message }),
      });
    },
  });
};

const emailService = createEmailService({
  provider: env.EMAIL_PROVIDER,
  apiKey: env.RESEND_API_KEY,
  from: env.EMAIL_FROM,
  replyTo: env.EMAIL_REPLY_TO,
  clientUrl: env.CLIENT_URL,
  contactRecipient: env.CONTACT_RECIPIENT_EMAIL,
});

export const getEmailDeliveryStatus = emailService.getStatus;
export const sendVerificationEmail = emailService.sendVerificationEmail;
export const sendVerificationResendEmail =
  emailService.sendVerificationResendEmail;
export const sendPasswordResetEmail =
  emailService.sendPasswordResetEmail;
export const sendContactMessage = emailService.sendContactMessage;
