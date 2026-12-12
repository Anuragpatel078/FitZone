import mongoose from "mongoose";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import toSafeUser from "../utils/user.js";
import { verifyAccessToken } from "../utils/token.js";
import env from "../config/env.js";

export const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[env.COOKIE_NAME];

  if (!token) {
    throw new ApiError(401, "Authentication required.");
  }

  let payload;

  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired authentication token.");
  }

  if (
    typeof payload?.userId !== "string" ||
    !mongoose.isValidObjectId(payload.userId)
  ) {
    throw new ApiError(401, "Invalid authentication token.");
  }

  const user = await User.findById(payload.userId).select(
    "+tokenVersion -password"
  );

  if (!user || !user.isActive) {
    throw new ApiError(401, "Account is unavailable.");
  }

  if (payload.tokenVersion !== user.tokenVersion) {
    throw new ApiError(401, "Authentication token is no longer valid.");
  }

  req.user = toSafeUser(user);
  next();
});

export const authorizeRoles =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      next(new ApiError(401, "Authentication required."));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new ApiError(403, "You are not allowed to perform this action."));
      return;
    }

    next();
  };

export const requireVerifiedEmail = (req, res, next) => {
  if (!req.user) {
    next(new ApiError(401, "Authentication required."));
    return;
  }

  if (
    req.user.role === "user"
    && req.user.isEmailVerified !== true
  ) {
    next(
      new ApiError(
        403,
        "Email verification is required to access this resource."
      )
    );
    return;
  }

  next();
};

export const createProtectedRoute = (...roles) => {
  if (roles.length === 0) {
    return [protect];
  }

  return [
    protect,
    authorizeRoles(...roles),
    ...(roles.includes("user") ? [requireVerifiedEmail] : []),
  ];
};
