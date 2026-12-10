const {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
} = require('../services/auth.service');

module.exports = {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
};