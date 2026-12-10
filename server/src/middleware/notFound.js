const ApiResponse = require('../utils/apiResponse');

const notFound = (req, res, next) => {
  ApiResponse.notFound(res, `Route ${req.originalUrl} not found`);
};

module.exports = notFound;