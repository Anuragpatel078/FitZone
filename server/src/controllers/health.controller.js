const mongoose = require('mongoose');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../middleware/asyncHandler');

const healthCheck = asyncHandler(async (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const dbState = states[dbStatus] || 'unknown';
  const isHealthy = dbStatus === 1;

  const healthData = {
    status: isHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: {
      status: dbState,
      host: mongoose.connection.host || 'unknown',
      name: mongoose.connection.name || 'unknown',
    },
    memory: process.memoryUsage(),
  };

  if (!isHealthy) {
    return ApiResponse.error(res, 'Database connection degraded', 503, healthData);
  }

  return ApiResponse.success(res, healthData, 'Server and database are healthy');
});

module.exports = { healthCheck };