import ApiError from "./ApiError.js";

export const requireBody = (req) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw new ApiError(400, "A valid JSON request body is required.");
  }

  return req.body;
};
