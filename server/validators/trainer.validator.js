import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const allowedListQueryKeys = new Set([
  "page",
  "limit",
  "search",
  "status",
]);
const allowedTrainerFields = new Set([
  "name",
  "email",
  "phone",
  "profileImage",
  "specialization",
  "experience",
  "bio",
  "availability",
]);
const trainerStatuses = new Set(["active", "inactive", "all"]);
const trainerIdPattern = /^[a-f\d]{24}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;

const createValidationError = (errors, message) =>
  new ApiError(400, message, errors);

const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const parsedValue = Number(value);

  if (!Number.isSafeInteger(parsedValue) || parsedValue > maximum) {
    return null;
  }

  return parsedValue;
};

const parseProfileImage = (value, errors) => {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    errors.push({
      field: "profileImage",
      message: "Must be an HTTPS URL, a root-relative path, or null.",
    });
    return undefined;
  }

  const profileImage = value.trim();

  if (!profileImage) {
    return null;
  }

  if (
    profileImage.length > 2048
    || /[\u0000-\u001f\u007f]/.test(profileImage)
  ) {
    errors.push({
      field: "profileImage",
      message: "Must be at most 2,048 characters and contain no control characters.",
    });
    return undefined;
  }

  if (
    profileImage.startsWith("/")
    && !profileImage.startsWith("//")
    && !profileImage.includes("\\")
  ) {
    return profileImage;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(profileImage);
  } catch {
    errors.push({
      field: "profileImage",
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
      field: "profileImage",
      message: "Must be an HTTPS URL without embedded credentials.",
    });
    return undefined;
  }

  return profileImage;
};

export const parseTrainerListQuery = (query = {}) => {
  const errors = [];

  for (const key of Object.keys(query)) {
    if (!allowedListQueryKeys.has(key)) {
      errors.push({
        field: key,
        message: "This query parameter is not supported.",
      });
    }
  }

  const page = parsePositiveInteger(query.page, 1, MAX_PAGE);
  const limit = parsePositiveInteger(
    query.limit,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE
  );

  if (page === null) {
    errors.push({
      field: "page",
      message: `Must be an integer between 1 and ${MAX_PAGE}.`,
    });
  }

  if (limit === null) {
    errors.push({
      field: "limit",
      message: `Must be an integer between 1 and ${MAX_PAGE_SIZE}.`,
    });
  }

  let search;

  if (query.search !== undefined) {
    if (typeof query.search !== "string") {
      errors.push({
        field: "search",
        message: "Must be a string.",
      });
    } else {
      search = query.search.trim();

      if (search.length > 100) {
        errors.push({
          field: "search",
          message: "Must be 100 characters or fewer.",
        });
      } else if (!search) {
        search = undefined;
      }
    }
  }

  let isActive;

  if (query.status !== undefined) {
    if (typeof query.status !== "string") {
      errors.push({
        field: "status",
        message: "Must be active, inactive, or all.",
      });
    } else {
      const status = query.status.trim().toLowerCase();

      if (!trainerStatuses.has(status)) {
        errors.push({
          field: "status",
          message: "Must be active, inactive, or all.",
        });
      } else if (status !== "all") {
        isActive = status === "active";
      }
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid trainer list query.");
  }

  return { page, limit, search, isActive };
};

const parseTrainerFields = (requestBody, { partial }) => {
  const errors = [];
  const unsupportedFields = Object.keys(requestBody).filter(
    (field) => !allowedTrainerFields.has(field)
  );

  for (const field of unsupportedFields) {
    errors.push({
      field,
      message: "This trainer field cannot be changed through this endpoint.",
    });
  }

  if (partial && Object.keys(requestBody).length === 0) {
    errors.push({
      field: "body",
      message: "At least one trainer profile field is required.",
    });
  }

  const trainer = {};

  for (const field of ["name", "email", "phone", "specialization", "experience"]) {
    if (!partial && !Object.hasOwn(requestBody, field)) {
      errors.push({
        field,
        message: "This field is required.",
      });
    }
  }

  if (Object.hasOwn(requestBody, "name")) {
    if (
      typeof requestBody.name !== "string"
      || !requestBody.name.trim()
      || requestBody.name.trim().length > 100
      || /[\u0000-\u001f\u007f]/.test(requestBody.name)
    ) {
      errors.push({
        field: "name",
        message: "Must be a non-empty string of at most 100 characters.",
      });
    } else {
      trainer.name = requestBody.name.trim();
    }
  }

  if (Object.hasOwn(requestBody, "email")) {
    if (
      typeof requestBody.email !== "string"
      || requestBody.email.trim().length > 254
      || !emailPattern.test(requestBody.email.trim())
    ) {
      errors.push({
        field: "email",
        message: "Must be a valid email address of at most 254 characters.",
      });
    } else {
      trainer.email = requestBody.email.trim().toLowerCase();
    }
  }

  if (Object.hasOwn(requestBody, "phone")) {
    if (
      typeof requestBody.phone !== "string"
      || !requestBody.phone.trim()
      || requestBody.phone.trim().length > 20
      || /[\u0000-\u001f\u007f]/.test(requestBody.phone)
    ) {
      errors.push({
        field: "phone",
        message: "Must be a non-empty string of at most 20 characters.",
      });
    } else {
      trainer.phone = requestBody.phone.trim();
    }
  }

  if (Object.hasOwn(requestBody, "specialization")) {
    if (
      typeof requestBody.specialization !== "string"
      || !requestBody.specialization.trim()
      || requestBody.specialization.trim().length > 150
      || /[\u0000-\u001f\u007f]/.test(requestBody.specialization)
    ) {
      errors.push({
        field: "specialization",
        message: "Must be a non-empty string of at most 150 characters.",
      });
    } else {
      trainer.specialization = requestBody.specialization.trim();
    }
  }

  if (Object.hasOwn(requestBody, "experience")) {
    if (
      !Number.isSafeInteger(requestBody.experience)
      || requestBody.experience < 0
    ) {
      errors.push({
        field: "experience",
        message: "Must be a non-negative whole number of years.",
      });
    } else {
      trainer.experience = requestBody.experience;
    }
  }

  if (Object.hasOwn(requestBody, "profileImage")) {
    const profileImage = parseProfileImage(requestBody.profileImage, errors);

    if (profileImage !== undefined) {
      trainer.profileImage = profileImage;
    }
  }

  for (const [field, maximum] of [["bio", 2000], ["availability", 500]]) {
    if (!Object.hasOwn(requestBody, field)) {
      continue;
    }

    const value = requestBody[field];

    if (
      value !== null
      && (
        typeof value !== "string"
        || value.trim().length > maximum
        || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
      )
    ) {
      errors.push({
        field,
        message: `Must be a string of at most ${maximum} characters or null.`,
      });
    } else {
      trainer[field] = typeof value === "string" ? value.trim() : null;
    }
  }

  if (errors.length > 0) {
    throw createValidationError(errors, "Invalid trainer fields.");
  }

  return trainer;
};

export const parseTrainerId = (value) => {
  if (typeof value !== "string" || !trainerIdPattern.test(value)) {
    throw createValidationError(
      [{ field: "trainerId", message: "Must be a valid MongoDB ID." }],
      "Invalid trainer ID."
    );
  }

  return value;
};

export const parseTrainerCreate = (body) =>
  parseTrainerFields(requireBody({ body }), { partial: false });

export const parseTrainerUpdate = (body) =>
  parseTrainerFields(requireBody({ body }), { partial: true });

export const parseTrainerStatusUpdate = (body) => {
  const requestBody = requireBody({ body });
  const fields = Object.keys(requestBody);

  if (
    fields.length !== 1
    || fields[0] !== "isActive"
    || typeof requestBody.isActive !== "boolean"
  ) {
    throw createValidationError(
      [{
        field: "isActive",
        message: "Must be the only field and a boolean.",
      }],
      "Invalid trainer status update."
    );
  }

  return { isActive: requestBody.isActive };
};

export const validateTrainerListQuery = (req, res, next) => {
  try {
    req.trainerListQuery = parseTrainerListQuery(req.query);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateTrainerIdParam = (req, res, next) => {
  try {
    req.trainerId = parseTrainerId(req.params.trainerId);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateTrainerCreate = (req, res, next) => {
  try {
    req.trainerCreate = parseTrainerCreate(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateTrainerUpdate = (req, res, next) => {
  try {
    req.trainerUpdate = parseTrainerUpdate(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateTrainerStatusUpdate = (req, res, next) => {
  try {
    req.trainerStatusUpdate = parseTrainerStatusUpdate(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
