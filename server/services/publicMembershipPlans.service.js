import { isPayablePrice } from "../utils/price.js";
import MembershipPlan from "../models/MembershipPlan.js";
import ApiError from "../utils/ApiError.js";
import { createPublicGymScopeResolver } from "./publicGymScope.service.js";

const SAFE_PUBLIC_PLAN_PROJECTION =
  "name description duration price features isActive isPublished";
const PUBLIC_PLAN_SORT = { createdAt: -1, _id: -1 };

const serializePublicPlan = (plan) => ({
  id: String(plan._id),
  name: plan.name,
  description: plan.description ?? null,
  duration: plan.duration,
  price: plan.price,
  features: Array.isArray(plan.features) ? [...plan.features] : [],
  isActive: true,
});

export const createPublicMembershipPlansService = ({
  GymModel,
  MembershipPlanModel = MembershipPlan,
} = {}) => {
  const getPublicGymId = createPublicGymScopeResolver({ GymModel });

  const listAvailablePlans = async () => {
    const gymId = await getPublicGymId();

    if (!gymId) {
      return { plans: [] };
    }

    const plans = await MembershipPlanModel.find({
      gym: gymId,
      isActive: true,
      isPublished: true,
    })
      .select(SAFE_PUBLIC_PLAN_PROJECTION)
      .sort(PUBLIC_PLAN_SORT)
      .lean();

    return { plans: plans.filter(({ price }) => isPayablePrice(price)).map(serializePublicPlan) };
  };

  const getAvailablePlanDetails = async (planId) => {
    const gymId = await getPublicGymId();

    if (!gymId) {
      throw new ApiError(404, "Membership plan not found.");
    }

    const plan = await MembershipPlanModel.findOne({
      _id: planId,
      gym: gymId,
      isActive: true,
      isPublished: true,
    })
      .select(SAFE_PUBLIC_PLAN_PROJECTION)
      .lean();

    if (!plan || !isPayablePrice(plan.price)) {
      throw new ApiError(404, "Membership plan not found.");
    }

    return { plan: serializePublicPlan(plan) };
  };

  return {
    listAvailablePlans,
    getAvailablePlanDetails,
  };
};

const publicMembershipPlansService = createPublicMembershipPlansService();

export default publicMembershipPlansService;
