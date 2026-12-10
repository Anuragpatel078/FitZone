const Plan = require('../models/Plan');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pickPlanPayload(body, { isCreate = false } = {}) {
  const payload = {};
  if (body.name !== undefined) payload.name = body.name.trim();
  if (body.durationInMonths !== undefined) payload.durationInMonths = body.durationInMonths;
  if (body.price !== undefined) payload.price = body.price;
  if (body.description !== undefined) payload.description = body.description.trim();
  if (body.features !== undefined) {
    payload.features = body.features.map((f) => f.trim()).filter(Boolean);
  }
  if (body.isActive !== undefined) payload.isActive = Boolean(body.isActive);
  else if (isCreate) payload.isActive = true;
  return payload;
}

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function listActivePlans() {
  return Plan.find({ isActive: true }).sort({ durationInMonths: 1, price: 1 });
}

async function listAllPlansAdmin() {
  return Plan.find({}).sort({ durationInMonths: 1, createdAt: -1 });
}

async function getActivePlanById(planId) {
  const plan = await Plan.findOne({ _id: planId, isActive: true });
  if (!plan) {
    throw createHttpError('Plan not found or inactive', 404);
  }
  return plan;
}

async function getPlanByIdAdmin(planId) {
  const plan = await Plan.findById(planId);
  if (!plan) {
    throw createHttpError('Plan not found', 404);
  }
  return plan;
}

async function createPlan(rawBody) {
  const payload = pickPlanPayload(rawBody, { isCreate: true });

  const duplicateName = await Plan.findOne({
    name: { $regex: new RegExp(`^${escapeRegex(payload.name)}$`, 'i') },
  });
  if (duplicateName) {
    throw createHttpError('A plan with this name already exists', 409);
  }

  return Plan.create(payload);
}

async function updatePlan(planId, rawBody) {
  const payload = pickPlanPayload(rawBody);
  if (Object.keys(payload).length === 0) {
    throw createHttpError('No valid plan fields provided for update', 400);
  }

  const existing = await Plan.findById(planId);
  if (!existing) {
    throw createHttpError('Plan not found', 404);
  }

  if (payload.name) {
    const conflict = await Plan.findOne({
      _id: { $ne: planId },
      name: { $regex: new RegExp(`^${escapeRegex(payload.name)}$`, 'i') },
    });
    if (conflict) {
      throw createHttpError('A plan with this name already exists', 409);
    }
  }

  Object.assign(existing, payload);
  await existing.save();
  return existing;
}

async function setPlanStatus(planId, isActive) {
  const plan = await Plan.findByIdAndUpdate(
    planId,
    { isActive: Boolean(isActive) },
    { returnDocument: 'after', runValidators: true }
  );
  if (!plan) {
    throw createHttpError('Plan not found', 404);
  }
  return plan;
}

module.exports = {
  listActivePlans,
  listAllPlansAdmin,
  getActivePlanById,
  getPlanByIdAdmin,
  createPlan,
  updatePlan,
  setPlanStatus,
};
