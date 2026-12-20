import crypto from "crypto";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  comparePassword,
  comparePasswordWithDummy,
  hashPassword,
} from "../utils/password.js";
import {
  generateAccessToken,
  verifyAccessToken,
} from "../utils/token.js";
import toSafeUser from "../utils/user.js";
import passwordValidator from "../utils/passwordValidator.js";
import {
  getEmailDeliveryStatus,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendVerificationResendEmail,
} from "../services/email.service.js";
import { requireBody } from "../utils/authValidation.js";
import env from "../config/env.js";
import notificationService from "../services/notification.service.js";
import { normalizePhoneNumber } from "../utils/phone.js";

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
};

const createEmailVerificationToken = () => {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  return {
    token,
    tokenHash,
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };
};

export const buildPasswordSecurityUpdate = (hashedPassword) => ({
  $set: {
    password: hashedPassword,
    failedLoginAttempts: 0,
  },
  $unset: {
    passwordResetTokenHash: 1,
    passwordResetExpiresAt: 1,
    lockUntil: 1,
  },
  $inc: {
    tokenVersion: 1,
  },
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = requireBody(req);
  const normalizedPhone = normalizePhoneNumber(phone);

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !normalizedPhone
  ) {
    throw new ApiError(
      400,
      "Name, email, password, and a valid phone number are required."
    );
  }

  const passwordValidationError = passwordValidator(password);

  if (passwordValidationError) {
    throw new ApiError(
      400,
      passwordValidationError
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new ApiError(
      409,
      "Registration could not be completed with the provided details."
    );
  }

  const deliveryStatus = getEmailDeliveryStatus();
  const hashedPassword = await hashPassword(password);
  const verification = createEmailVerificationToken();
  const user = await User.create({
    name,
    email: normalizedEmail,
    password: hashedPassword,
    phone: normalizedPhone,
    role: "user",
    isEmailVerified: false,
    emailVerificationTokenHash: verification.tokenHash,
    emailVerificationExpires: verification.expires,
  });

  const delivery =
    deliveryStatus === "configured"
      ? await sendVerificationEmail({
          email: normalizedEmail,
          verificationToken: verification.token,
        })
      : { status: "unavailable", delivered: false };
  await notificationService.createPostCommit({
    user: user._id,
    sourceKey: `registration:${user._id}`,
    title: "Welcome to FITZONE",
    message: "Your account has been created. Verify your email to unlock all features.",
    type: "account",
  });
  const accessToken = generateAccessToken(user);

  res.cookie(env.COOKIE_NAME, accessToken, cookieOptions);
  res.status(201).json(
    new ApiResponse(
      201,
      {
        user: toSafeUser(user),
        isEmailVerified: false,
        emailDeliveryStatus: delivery.status,
      },
      delivery.status === "sent"
        ? "Account created successfully. Verification email sent."
        : "Account created successfully. Email verification is currently unavailable."
    )
  );
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = requireBody(req);

  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string"
  ) {
    throw new ApiError(400, "Email and password are required.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select(
    "+password +tokenVersion +isEmailVerified +failedLoginAttempts +lockUntil"
  );

  if (user?.lockUntil && user.lockUntil > new Date()) {
    throw new ApiError(
      401,
      "Invalid email or password."
    );
  }

  const passwordMatches = await comparePasswordWithDummy(
    password,
    user?.password
  );
  if (!passwordMatches) {
    if (user) {
      const now = new Date();
      const nextAttempts = {
        $add: [
          { $ifNull: ["$failedLoginAttempts", 0] },
          1,
        ],
      };
      const resetAttempts = {
        $cond: [
          {
            $and: [
              { $ne: [{ $ifNull: ["$lockUntil", null] }, null] },
              { $lte: ["$lockUntil", now] },
            ],
          },
          1,
          nextAttempts,
        ],
      };
      const updateResult = await User.collection.findOneAndUpdate(
        {
          _id: user._id,
          $or: [
            { lockUntil: { $exists: false } },
            { lockUntil: null },
            { lockUntil: { $lte: now } },
          ],
        },
        [
          {
            $set: {
              failedLoginAttempts: resetAttempts,
            },
          },
          {
            $set: {
              lockUntil: {
                $cond: [
                  {
                    $gte: [
                      "$failedLoginAttempts",
                      env.ACCOUNT_LOCKOUT_THRESHOLD,
                    ],
                  },
                  new Date(
                    Date.now() + env.ACCOUNT_LOCKOUT_DURATION_MS
                  ),
                  null,
                ],
              },
            },
          },
        ],
        {
          returnDocument: "after",
        }
      );
      const updatedUser =
        updateResult && "value" in updateResult
          ? updateResult.value
          : updateResult;

      if (!updatedUser) {
        throw new ApiError(
          401,
          "Invalid email or password."
        );
      }
    }

    throw new ApiError(401, "Invalid email or password.");
  }

  if (!user.isActive) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const now = new Date();
  const activeUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      $or: [
        { lockUntil: { $exists: false } },
        { lockUntil: null },
        { lockUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        failedLoginAttempts: 0,
      },
      $unset: {
        lockUntil: 1,
      },
    },
    {
      returnDocument: "after",
    }
  );

  if (!activeUser) {
    throw new ApiError(
      423,
      "Unable to complete login at this time. Please try again later."
    );
  }

  const accessToken = generateAccessToken(user);

  res.cookie(env.COOKIE_NAME, accessToken, cookieOptions);
  res.status(200).json(
    new ApiResponse(
      200,
      {
        user: toSafeUser(user),
      },
      "Login successful."
    )
  );
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[env.COOKIE_NAME];

  if (token) {
    let payload;

    try {
      payload = verifyAccessToken(token);
    } catch {
      payload = null;
    }

    if (
      payload?.userId &&
      Number.isInteger(payload.tokenVersion)
    ) {
      await User.updateOne(
        {
          _id: payload.userId,
          tokenVersion: payload.tokenVersion,
        },
        { $inc: { tokenVersion: 1 } }
      );
    }
  }

  res.clearCookie(env.COOKIE_NAME, cookieOptions);
  res.status(200).json(
    new ApiResponse(200, null, "Logout successful.")
  );
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json(
    new ApiResponse(200, { user: req.user }, "Current user retrieved.")
  );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = requireBody(req);

  if (typeof email !== "string" || !email.trim()) {
    throw new ApiError(400, "Email is required.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (
    user &&
    getEmailDeliveryStatus() === "configured"
  ) {
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    const resetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const delivery = await sendPasswordResetEmail({
      email: normalizedEmail,
      resetToken,
    });

    if (delivery.delivered) {
      user.passwordResetTokenHash = resetTokenHash;
      user.passwordResetExpiresAt = resetExpiresAt;
      await user.save();
    }
  }

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      "If an account exists for this email, password reset instructions may be available."
    )
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = requireBody(req);

  if (
    typeof token !== "string" ||
    !token ||
    typeof password !== "string"
  ) {
    throw new ApiError(400, "Reset token and new password are required.");
  }

  const passwordValidationError = passwordValidator(password);

  if (passwordValidationError) {
    throw new ApiError(400, passwordValidationError);
  }

  const resetTokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
  const hashedPassword = await hashPassword(password);
  const user = await User.findOneAndUpdate(
    {
      passwordResetTokenHash: resetTokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    },
    buildPasswordSecurityUpdate(hashedPassword),
    {
      returnDocument: "after",
    }
  );

  if (!user) {
    throw new ApiError(
      400,
      "Reset token is invalid or has expired."
    );
  }

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      "Password reset successfully. Please log in with your new password."
    )
  );
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = requireBody(req);

  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    typeof newPassword !== "string"
  ) {
    throw new ApiError(
      400,
      "Current password and new password are required."
    );
  }

  const user = await User.findById(req.user.id).select(
    "+password +tokenVersion"
  );

  if (!user) {
    throw new ApiError(401, "Authentication required.");
  }

  const isCurrentPasswordValid = await comparePassword(
    currentPassword,
    user.password
  );

  if (!isCurrentPasswordValid) {
    throw new ApiError(401, "Current password is incorrect.");
  }

  const passwordValidationError = passwordValidator(newPassword);

  if (passwordValidationError) {
    throw new ApiError(400, passwordValidationError);
  }

  const isSamePassword = await comparePassword(
    newPassword,
    user.password
  );

  if (isSamePassword) {
    throw new ApiError(
      400,
      "New password must be different from the current password."
    );
  }

  const hashedPassword = await hashPassword(newPassword);
  const updatedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      tokenVersion: user.tokenVersion,
    },
    buildPasswordSecurityUpdate(hashedPassword),
    {
      returnDocument: "after",
    }
  );

  if (!updatedUser) {
    throw new ApiError(
      401,
      "Authentication session is no longer valid."
    );
  }

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      "Password changed successfully. Please log in again."
    )
  );
});

export const verifyEmail = asyncHandler(async (req, res) => {
  res.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private"
  );
  const { token } = req.query;

  if (typeof token !== "string" || !token) {
    throw new ApiError(400, "Verification token is required.");
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOneAndUpdate(
    {
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    },
    {
      $set: {
        isEmailVerified: true,
        emailVerified: true,
      },
      $unset: {
        emailVerificationTokenHash: 1,
        emailVerificationExpires: 1,
      },
    },
    {
      returnDocument: "after",
    }
  );

  if (!user) {
    throw new ApiError(
      400,
      "Verification token is invalid or has expired."
    );
  }

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      "Email verified successfully."
    )
  );
});

export const resendVerification = asyncHandler(async (req, res) => {
  const { email } = requireBody(req);

  if (typeof email !== "string" || !email.trim()) {
    throw new ApiError(400, "Email is required.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (
    user &&
    !(user.isEmailVerified ?? user.emailVerified ?? false) &&
    getEmailDeliveryStatus() === "configured"
  ) {
    const verification = createEmailVerificationToken();

    const delivery = await sendVerificationResendEmail({
      email: normalizedEmail,
      verificationToken: verification.token,
    });

    if (delivery.delivered) {
      user.emailVerificationTokenHash = verification.tokenHash;
      user.emailVerificationExpires = verification.expires;
      await user.save();
    }
  }

  res.status(200).json(
    new ApiResponse(
      200,
      {
        isEmailVerified: false,
      },
      "If an unverified account exists, verification instructions may be sent."
    )
  );
});
