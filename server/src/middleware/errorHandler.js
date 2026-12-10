const ApiResponse = require('../utils/apiResponse');

const errorHandler = (err, req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';

  console.error(`[${new Date().toISOString()}] Error:`, {
    message: err.message,
    ...(!isProduction && { stack: err.stack }),
    path: req.path,
    method: req.method,
    ip: req.ip,
  });

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return ApiResponse.validationError(res, errors);
  }

  if (err.name === 'CastError') {
    return ApiResponse.error(res, 'Invalid resource ID', 400);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'Field';
    return ApiResponse.conflict(res, `${field} already exists`);
  }

  if (err.name === 'JsonWebTokenError') {
    return ApiResponse.unauthorized(res, 'Invalid token');
  }

  if (err.name === 'TokenExpiredError') {
    return ApiResponse.unauthorized(res, 'Token expired');
  }

  const statusCode = err.statusCode || 500;
  const message =
    isProduction && statusCode >= 500
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';

  return ApiResponse.error(res, message, statusCode);
};

module.exports = errorHandler;
