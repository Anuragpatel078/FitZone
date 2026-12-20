import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";
import { normalizePhoneNumber } from "../utils/phone.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedProfileFields = new Set(["name", "phone", "profileImage"]);
const allowedGymFields = new Set([
  "name",
  "description",
  "about",
  "logo",
  "coverImage",
  "contactInfo",
  "address",
  "socialLinks",
  "facilities",
]);
const nestedFields = {
  contactInfo: new Set(["email", "phone"]),
  address: new Set([
    "line1",
    "line2",
    "city",
    "state",
    "postalCode",
    "country",
  ]),
  socialLinks: new Set(["website", "facebook", "instagram", "youtube"]),
};

const createValidationError = (errors, message) =>
  new ApiError(400, message, errors);

const validateObjectKeys = (value, allowed, field, errors) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    errors.push({
      field,
      message: "Must be an object.",
    });
    return false;
  }

  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      errors.push({
        field: field ? `${field}.${key}` : key,
        message: "This field is not supported.",
      });
    }
  }

  return true;
};

const parseText = (
  value,
  field,
  errors,
  { maxLength, required = false, nullable = false } = {}
) => {
  if (value === null && nullable) {
    return null;
  }

  if (typeof value !== "string") {
    errors.push({
      field,
      message: nullable
        ? "Must be a string or null."
        : "Must be a string.",
    });
    return undefined;
  }

  const normalized = value.trim();

  if (required && !normalized) {
    errors.push({
      field,
      message: "This field is required.",
    });
    return undefined;
  }

  if (
    normalized.length > maxLength
    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(normalized)
  ) {
    errors.push({
      field,
      message: `Must be at most ${maxLength} characters and contain no control characters.`,
    });
    return undefined;
  }

  return normalized || (nullable ? null : "");
};

const parsePhone = (value, field, errors) => {
  const phone = parseText(value, field, errors, {
    maxLength: 20,
    nullable: true,
  });

  if (phone === undefined || phone === null) {
    return phone;
  }

  const normalizedPhone = normalizePhoneNumber(phone);
  if (!normalizedPhone) {
    errors.push({
      field,
      message: "Enter a valid phone number with 7 to 15 digits.",
    });
    return undefined;
  }

  return normalizedPhone;
};

const parseEmail = (value, field, errors) => {
  const email = parseText(value, field, errors, {
    maxLength: 254,
    nullable: true,
  });

  if (email === undefined || email === null) {
    return email;
  }

  const normalized = email.toLowerCase();

  if (!emailPattern.test(normalized)) {
    errors.push({
      field,
      message: "Enter a valid email address.",
    });
    return undefined;
  }

  return normalized;
};

const parseHttpsOrLocalPath = (value, field, errors) => {
  const candidate = parseText(value, field, errors, {
    maxLength: 2048,
    nullable: true,
  });

  if (candidate === undefined || candidate === null) {
    return candidate;
  }

  if (!candidate) {
    return null;
  }

  if (
    candidate.startsWith("/")
    && !candidate.startsWith("//")
    && !candidate.includes("\\")
  ) {
    return candidate;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(candidate);
  } catch {
    errors.push({
      field,
      message: "Must be an HTTPS URL or a root-relative path.",
    });
    return undefined;
  }

  if (
    parsedUrl.protocol !== "https:"
    || parsedUrl.username
    || parsedUrl.password
  ) {
    errors.push({
      field,
      message: "Must be an HTTPS URL without embedded credentials.",
    });
    return undefined;
  }

  return candidate;
};

const parseHttpsUrl = (value, field, errors) => {
  const candidate = parseText(value, field, errors, {
    maxLength: 2048,
    nullable: true,
  });

  if (candidate === undefined || candidate === null || !candidate) {
    return candidate === "" ? null : candidate;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(candidate);
  } catch {
    errors.push({
      field,
      message: "Must be a valid HTTPS URL.",
    });
    return undefined;
  }

  if (
    parsedUrl.protocol !== "https:"
    || parsedUrl.username
    || parsedUrl.password
  ) {
    errors.push({
      field,
      message: "Must be an HTTPS URL without embedded credentials.",
    });
    return undefined;
  }

  return candidate;
};

export const parseSettingsGymId = (value) => {
  if (typeof value !== "string" || !objectIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "gymId", message: "Must be a valid gym ID." }],
      "Invalid gym identifier."
    );
  }

  return value;
};

export const parseSettingsProfileUpdate = (requestBody) => {
  const errors = [];
  const isValidObject = validateObjectKeys(
    requestBody,
    allowedProfileFields,
    "",
    errors
  );

  if (!isValidObject) {
    throw createValidationError(errors, "Invalid owner profile settings.");
  }

  const profile = {};

  if (Object.hasOwn(requestBody, "name")) {
    const name = parseText(requestBody.name, "name", errors, {
      maxLength: 100,
      required: true,
    });

    if (name !== undefined) {
      profile.name = name;
    }
  }

  if (Object.hasOwn(requestBody, "phone")) {
    const phone = parsePhone(requestBody.phone, "phone", errors);

    if (phone !== undefined) {
      profile.phone = phone;
    }
  }

  if (Object.hasOwn(requestBody, "profileImage")) {
    const profileImage = parseHttpsOrLocalPath(
      requestBody.profileImage,
      "profileImage",
      errors
    );

    if (profileImage !== undefined) {
      profile.profileImage = profileImage;
    }
  }

  if (Object.keys(profile).length === 0 && errors.length === 0) {
    errors.push({
      field: "body",
      message: "At least one supported profile field is required.",
    });
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid owner profile settings.");
  }

  return profile;
};

export const parseSettingsGymUpdate = (requestBody) => {
  const errors = [];
  const isValidObject = validateObjectKeys(
    requestBody,
    allowedGymFields,
    "",
    errors
  );

  if (!isValidObject) {
    throw createValidationError(errors, "Invalid gym settings.");
  }

  const updates = {};

  const stringFields = [
    ["name", 150, true],
    ["description", 1000, false],
    ["about", 5000, false],
  ];

  stringFields.forEach(([field, maxLength, required]) => {
    if (!Object.hasOwn(requestBody, field)) {
      return;
    }

    const value = parseText(requestBody[field], field, errors, {
      maxLength,
      required,
      nullable: !required,
    });

    if (value !== undefined) {
      updates[field] = value;
    }
  });

  ["logo", "coverImage"].forEach((field) => {
    if (!Object.hasOwn(requestBody, field)) {
      return;
    }

    const value = parseHttpsOrLocalPath(requestBody[field], field, errors);

    if (value !== undefined) {
      updates[field] = value;
    }
  });

  Object.entries(nestedFields).forEach(([group, fields]) => {
    if (!Object.hasOwn(requestBody, group)) {
      return;
    }

    const nested = requestBody[group];

    if (!validateObjectKeys(nested, fields, group, errors)) {
      return;
    }

    for (const field of Object.keys(nested)) {
      let value;
      const path = `${group}.${field}`;

      if (group === "contactInfo" && field === "email") {
        value = parseEmail(nested[field], path, errors);
      } else if (group === "contactInfo" && field === "phone") {
        value = parsePhone(nested[field], path, errors);
      } else if (group === "address") {
        const addressField = field === "line1"
          || field === "city"
          || field === "state"
          || field === "postalCode"
          || field === "country";
        const maxLength = {
          line1: 200,
          line2: 200,
          city: 100,
          state: 100,
          postalCode: 20,
          country: 100,
        }[field];
        value = parseText(nested[field], path, errors, {
          maxLength,
          required: addressField,
          nullable: field === "line2",
        });
      } else {
        value = parseHttpsUrl(nested[field], path, errors);
      }

      if (value !== undefined) {
        updates[path] = value;
      }
    }
  });

  if (Object.hasOwn(requestBody, "facilities")) {
    const facilities = requestBody.facilities;

    if (!Array.isArray(facilities) || facilities.length > 50) {
      errors.push({
        field: "facilities",
        message: "Must be an array of at most 50 facility names.",
      });
    } else {
      const normalizedFacilities = [];

      facilities.forEach((facility, index) => {
        const value = parseText(
          facility,
          `facilities.${index}`,
          errors,
          { maxLength: 100, required: true }
        );

        if (value !== undefined) {
          normalizedFacilities.push(value);
        }
      });

      const uniqueFacilities = new Set(
        normalizedFacilities.map((facility) => facility.toLowerCase())
      );

      if (uniqueFacilities.size !== normalizedFacilities.length) {
        errors.push({
          field: "facilities",
          message: "Facility names must be unique.",
        });
      } else {
        updates.facilities = normalizedFacilities;
      }
    }
  }

  if (Object.keys(updates).length === 0 && errors.length === 0) {
    errors.push({
      field: "body",
      message: "At least one supported gym field is required.",
    });
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid gym settings.");
  }

  return updates;
};

export const validateSettingsGymId = (req, res, next) => {
  try {
    req.settingsGymId = parseSettingsGymId(req.params.gymId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateSettingsProfileUpdate = (req, res, next) => {
  try {
    req.settingsProfile = parseSettingsProfileUpdate(requireBody(req));
    next();
  } catch (error) {
    next(error);
  }
};

export const validateSettingsGymUpdate = (req, res, next) => {
  try {
    req.settingsGymUpdate = parseSettingsGymUpdate(requireBody(req));
    next();
  } catch (error) {
    next(error);
  }
};
