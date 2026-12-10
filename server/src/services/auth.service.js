const crypto = require('crypto');
const User = require('../models/User');
const { generateAccessToken, generateResetToken } = require('../utils/token');
const emailService = require('./email.service');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../middleware/asyncHandler');

const cookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  };
};

const clearCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
};

const sanitizeUser = (user) => {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    profileImage: user.profileImage,
    lastLogin: user.lastLogin,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return ApiResponse.conflict(res, 'Email already registered');
  }

  // Password is hashed once in User pre('save') hook; role is locked to 'user'
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    password,
    role: 'user',
  });

  const token = generateAccessToken(user._id, user.tokenVersion ?? 0);
  res.cookie('token', token, cookieOptions());

  if (emailService.checkConfiguration()) {
    await emailService.sendWelcomeEmail(user.email, user.name);
  }

  return ApiResponse.success(res, { user: sanitizeUser(user) }, 'Registration successful', 201);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+password +tokenVersion');
  if (!user) {
    return ApiResponse.unauthorized(res, 'Invalid credentials');
  }

  if (!user.isActive) {
    return ApiResponse.forbidden(res, 'Account is deactivated');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return ApiResponse.unauthorized(res, 'Invalid credentials');
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const token = generateAccessToken(user._id, user.tokenVersion ?? 0);
  res.cookie('token', token, cookieOptions());

  return ApiResponse.success(res, { user: sanitizeUser(user) }, 'Login successful');
});

const logout = asyncHandler(async (req, res) => {
  res.clearCookie('token', clearCookieOptions());
  return ApiResponse.success(res, null, 'Logged out successfully');
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    return ApiResponse.notFound(res, 'User not found');
  }
  return ApiResponse.success(res, { user: sanitizeUser(user) }, 'User retrieved successfully');
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, profileImage } = req.body;
  const allowedFields = {};

  if (name !== undefined) allowedFields.name = name.trim();
  if (phone !== undefined) allowedFields.phone = phone.trim();
  if (profileImage !== undefined) {
    allowedFields.profileImage = profileImage === '' ? null : profileImage;
  }

  if (Object.keys(allowedFields).length === 0) {
    return ApiResponse.error(res, 'No valid profile fields provided for update', 400);
  }

  const user = await User.findByIdAndUpdate(req.user._id, allowedFields, {
    returnDocument: 'after',
    runValidators: true,
  });

  if (!user) {
    return ApiResponse.notFound(res, 'User not found');
  }

  return ApiResponse.success(res, { user: sanitizeUser(user) }, 'Profile updated successfully');
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!user) {
    return ApiResponse.notFound(res, 'User not found');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    return ApiResponse.unauthorized(res, 'Current password is incorrect');
  }

  if (currentPassword === newPassword) {
    return ApiResponse.error(res, 'New password must be different from current password', 400);
  }

  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  res.clearCookie('token', clearCookieOptions());

  return ApiResponse.success(res, null, 'Password changed successfully. Please log in again.');
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail });
  if (!user || !user.isActive) {
    return ApiResponse.success(res, null, 'If the email exists, a reset link will be sent');
  }

  const { resetToken, hashedToken } = generateResetToken();
  user.passwordResetToken = hashedToken;
  user.passwordResetExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
  await user.save({ validateBeforeSave: false });

  await emailService.sendPasswordResetEmail(user.email, resetToken, user.name);

  return ApiResponse.success(res, null, 'If the email exists, a reset link will be sent');
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+password +tokenVersion');

  if (!user) {
    return ApiResponse.error(res, 'Invalid or expired reset token', 400);
  }

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  res.clearCookie('token', clearCookieOptions());

  return ApiResponse.success(res, null, 'Password reset successfully. Please log in again.');
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  cookieOptions,
  clearCookieOptions,
  sanitizeUser,
};
