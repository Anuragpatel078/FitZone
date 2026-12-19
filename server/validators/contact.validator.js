import crypto from "crypto";
import ApiError from "../utils/ApiError.js";

const EMAIL_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const PHONE_PATTERN = /^[+()\d\s-]+$/;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const UNSAFE_TEXT_PATTERN =
  /[\r\n\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/;

const requirePlainText = (value, field, maxLength) => {
  if (
    typeof value !== "string"
    || value.trim().length === 0
    || value.trim().length > maxLength
    || UNSAFE_TEXT_PATTERN.test(value)
  ) {
    throw new ApiError(400, `Invalid ${field}.`);
  }
  return value.trim().replace(/[ \t]+/g, " ");
};

export const parseContactSubmission = (body, idempotencyKeyHeader) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Invalid contact submission.");
  }

  const allowedFields = ["name", "email", "phone", "subject", "message"];
  if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
    throw new ApiError(400, "Invalid contact submission.");
  }

  const name = requirePlainText(body.name, "name", 80);
  if (name.length < 2) {
    throw new ApiError(400, "Invalid name.");
  }

  if (
    typeof body.email !== "string"
    || body.email.trim().length > 254
    || !EMAIL_PATTERN.test(body.email.trim())
  ) {
    throw new ApiError(400, "Invalid email.");
  }
  const email = body.email.trim().toLowerCase();

  let phone = null;
  if (body.phone !== undefined && body.phone !== null && body.phone !== "") {
    if (
      typeof body.phone !== "string"
      || !PHONE_PATTERN.test(body.phone)
    ) {
      throw new ApiError(400, "Invalid phone number.");
    }
    phone = body.phone.trim().replace(/[ \t]+/g, " ");
    const digitCount = phone.replace(/\D/g, "").length;
    if (digitCount < 7 || digitCount > 15 || phone.length > 24) {
      throw new ApiError(400, "Invalid phone number.");
    }
  }

  const subject = requirePlainText(body.subject, "subject", 120);
  if (subject.length < 3) {
    throw new ApiError(400, "Invalid subject.");
  }

  if (
    typeof body.message !== "string"
    || body.message.trim().length < 10
    || body.message.trim().length > 1000
    || UNSAFE_TEXT_PATTERN.test(body.message)
  ) {
    throw new ApiError(400, "Invalid message.");
  }
  const message = body.message.trim().replace(/[ \t]+/g, " ");

  if (
    typeof idempotencyKeyHeader !== "string"
    || !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKeyHeader)
  ) {
    throw new ApiError(400, "A valid idempotency key is required.");
  }

  const idempotencyKeyHash = crypto
    .createHash("sha256")
    .update(idempotencyKeyHeader)
    .digest("hex");

  return {
    name,
    email,
    phone,
    subject,
    message,
    idempotencyKeyHash,
  };
};

export const validateContactSubmission = (req, res, next) => {
  try {
    req.contactSubmission = parseContactSubmission(
      req.body,
      req.get("Idempotency-Key")
    );
    next();
  } catch (error) {
    next(error);
  }
};
