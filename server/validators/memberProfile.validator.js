import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const PROFILE_FIELDS = new Set(["name", "phone", "profileImage"]);
const PASSWORD_FIELDS = new Set(["currentPassword", "newPassword"]);
const MAX_PROFILE_IMAGE_URL_LENGTH = 2048;
const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]*$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;

const invalidBody = (message, field) =>
  new ApiError(
    400,
    message,
    field ? [{ field, message }] : []
  );

const assertAllowedFields = (body, allowedFields, message) => {
  const unsupportedFields = Object.keys(body).filter(
    (field) => !allowedFields.has(field)
  );

  if (unsupportedFields.length > 0) {
    throw new ApiError(
      400,
      message,
      unsupportedFields.map((field) => ({
        field,
        message: "This field cannot be changed through this endpoint.",
      }))
    );
  }
};

const validateName = (value) => {
  if (typeof value !== "string") {
    throw invalidBody("Name must be a string.", "name");
  }

  const name = value.trim();

  if (
    !name
    || name.length > 100
    || CONTROL_CHARACTER_PATTERN.test(name)
  ) {
    throw invalidBody(
      "Name must be between 1 and 100 characters.",
      "name"
    );
  }

  return name;
};

const validatePhone = (value) => {
  if (value === null || (typeof value === "string" && !value.trim())) {
    return null;
  }

  if (typeof value !== "string") {
    throw invalidBody("Phone must be a string or null.", "phone");
  }

  const phone = value.trim();
  const digitCount = phone.replace(/\D/g, "").length;

  if (
    phone.length > 20
    || !PHONE_PATTERN.test(phone)
    || digitCount < 7
    || digitCount > 15
  ) {
    throw invalidBody(
      "Enter a valid phone number with 7 to 15 digits.",
      "phone"
    );
  }

  return phone;
};

const validateProfileImage = (value) => {
  if (value === null || (typeof value === "string" && !value.trim())) {
    return null;
  }

  if (
    typeof value !== "string"
    || value.trim().length > MAX_PROFILE_IMAGE_URL_LENGTH
    || CONTROL_CHARACTER_PATTERN.test(value)
  ) {
    throw invalidBody(
      "Profile image must be a valid HTTPS URL, a root-relative path, or null.",
      "profileImage"
    );
  }

  const imageUrl = value.trim();

  if (
    imageUrl.startsWith("/uploads/")
    && !imageUrl.includes("\\")
    && !imageUrl.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    return imageUrl;
  }

  if (imageUrl.startsWith("/")) {
    throw invalidBody(
      "Profile image must be a valid HTTPS URL or a legacy /uploads path.",
      "profileImage"
    );
  }

  let url;

  try {
    url = new URL(imageUrl);
  } catch {
    throw invalidBody(
      "Profile image must be a valid HTTPS URL, a root-relative path, or null.",
      "profileImage"
    );
  }

  if (
    url.protocol !== "https:"
    || !url.hostname
    || url.username
    || url.password
  ) {
    throw invalidBody(
      "Profile image must be a valid HTTPS URL, a root-relative path, or null.",
      "profileImage"
    );
  }

  return imageUrl;
};

export const parseMemberProfileBody = (rawBody) => {
  const body = requireBody({ body: rawBody });
  assertAllowedFields(
    body,
    PROFILE_FIELDS,
    "Unsupported member profile fields."
  );

  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw invalidBody("Provide at least one profile field to update.");
  }

  const profile = {};

  if (Object.hasOwn(body, "name")) {
    profile.name = validateName(body.name);
  }

  if (Object.hasOwn(body, "phone")) {
    profile.phone = validatePhone(body.phone);
  }

  if (Object.hasOwn(body, "profileImage")) {
    profile.profileImage = validateProfileImage(body.profileImage);
  }

  return profile;
};

export const parseMemberPasswordChangeBody = (rawBody) => {
  const body = requireBody({ body: rawBody });
  assertAllowedFields(
    body,
    PASSWORD_FIELDS,
    "Unsupported password change fields."
  );

  if (
    typeof body.currentPassword !== "string"
    || !body.currentPassword
    || typeof body.newPassword !== "string"
    || !body.newPassword
  ) {
    throw invalidBody(
      "Current password and new password are required."
    );
  }

  return {
    currentPassword: body.currentPassword,
    newPassword: body.newPassword,
  };
};

export const validateMemberProfileBody = (req, res, next) => {
  try {
    req.memberProfileInput = parseMemberProfileBody(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateMemberPasswordChangeBody = (req, res, next) => {
  try {
    req.body = parseMemberPasswordChangeBody(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
