const asyncHandler = require('../middleware/asyncHandler');
const ApiResponse = require('../utils/apiResponse');
const planService = require('../services/plan.service');

const getActivePlans = asyncHandler(async (req, res) => {
  const plans = await planService.listActivePlans();
  return ApiResponse.success(res, { plans }, 'Active plans retrieved successfully');
});

const getActivePlanById = asyncHandler(async (req, res) => {
  const plan = await planService.getActivePlanById(req.params.id);
  return ApiResponse.success(res, { plan }, 'Plan retrieved successfully');
});

const getAllPlansAdmin = asyncHandler(async (req, res) => {
  const plans = await planService.listAllPlansAdmin();
  return ApiResponse.success(res, { plans }, 'All plans retrieved successfully');
});

const getPlanByIdAdmin = asyncHandler(async (req, res) => {
  const plan = await planService.getPlanByIdAdmin(req.params.id);
  return ApiResponse.success(res, { plan }, 'Plan retrieved successfully');
});

const createPlan = asyncHandler(async (req, res) => {
  const plan = await planService.createPlan(req.body);
  return ApiResponse.success(res, { plan }, 'Plan created successfully', 201);
});

const updatePlan = asyncHandler(async (req, res) => {
  const plan = await planService.updatePlan(req.params.id, req.body);
  return ApiResponse.success(res, { plan }, 'Plan updated successfully');
});

const updatePlanStatus = asyncHandler(async (req, res) => {
  const plan = await planService.setPlanStatus(req.params.id, req.body.isActive);
  return ApiResponse.success(
    res,
    { plan },
    `Plan ${plan.isActive ? 'activated' : 'deactivated'} successfully`
  );
});

module.exports = {
  getActivePlans,
  getActivePlanById,
  getAllPlansAdmin,
  getPlanByIdAdmin,
  createPlan,
  updatePlan,
  updatePlanStatus,
};
