import crypto from "crypto";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import env from "../config/env.js";

const csrfCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
  path: "/",
};

export const issueCsrfToken = (req, res) => {
  const csrfToken = crypto.randomBytes(32).toString("hex");

  res.cookie(env.CSRF_COOKIE_NAME, csrfToken, csrfCookieOptions);
  res.status(200).json(
    new ApiResponse(
      200,
      { csrfToken },
      "CSRF token issued."
    )
  );
};

export const requireCsrfToken = (req, res, next) => {
  if (!req.cookies?.[env.COOKIE_NAME]) {
    next();
    return;
  }

  return validateCsrfToken(req, next);
};

export const requireCsrfTokenAlways = (req, res, next) =>
  validateCsrfToken(req, next);

const validateCsrfToken = (req, next) => {
  const cookieToken = req.cookies?.[env.CSRF_COOKIE_NAME];
  const headerToken = req.get("X-CSRF-Token");
  const tokenPattern = /^[a-f0-9]{64}$/;

  if (
    typeof cookieToken !== "string" ||
    typeof headerToken !== "string" ||
    !tokenPattern.test(cookieToken) ||
    !tokenPattern.test(headerToken)
  ) {
    next(new ApiError(403, "Invalid CSRF token."));
    return;
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);

  if (!crypto.timingSafeEqual(cookieBuffer, headerBuffer)) {
    next(new ApiError(403, "Invalid CSRF token."));
    return;
  }

  next();
};
