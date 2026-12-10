const { verifyToken } = require('../utils/token');
const User = require('../models/User');
const ApiResponse = require('../utils/apiResponse');

const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return ApiResponse.unauthorized(res, 'Token expired');
      }
      return ApiResponse.unauthorized(res, 'Invalid token');
    }

    const user = await User.findById(decoded.id).select('+tokenVersion');
    if (!user) {
      return ApiResponse.unauthorized(res, 'User no longer exists');
    }

    if (!user.isActive) {
      return ApiResponse.forbidden(res, 'Account is deactivated');
    }

    if ((user.tokenVersion ?? 0) !== (decoded.tokenVersion ?? 0)) {
      return ApiResponse.unauthorized(res, 'Token invalidated. Please log in again.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return next();
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return next();
    }

    const user = await User.findById(decoded.id).select('+tokenVersion');
    if (
      user &&
      user.isActive &&
      (user.tokenVersion ?? 0) === (decoded.tokenVersion ?? 0)
    ) {
      req.user = user;
    }
    next();
  } catch {
    next();
  }
};

module.exports = {
  protect,
  authenticate: protect,
  optionalAuth,
};
