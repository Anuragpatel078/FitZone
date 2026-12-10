const express = require('express');
const { validationResult } = require('express-validator');
const { updateProfile, changePassword } = require('../controllers/user.controller');
const { updateProfileValidator, changePasswordValidator } = require('../validators/user.validator');
const { protect } = require('../middleware/auth');
const ApiResponse = require('../utils/apiResponse');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(
      res,
      errors.array().map((e) => ({ field: e.path, message: e.msg }))
    );
  }
  next();
};

router.use(protect);

router.patch('/profile', updateProfileValidator, validate, updateProfile);
router.patch('/change-password', changePasswordValidator, validate, changePassword);

module.exports = router;
