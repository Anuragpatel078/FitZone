import Gym from "../models/Gym.js";
import Membership from "../models/Membership.js";
import MembershipPlan from "../models/MembershipPlan.js";
import ApiError from "../utils/ApiError.js";

const SAFE_PLAN_PROJECTION =
  "name description duration price features isActive createdAt updatedAt";
const HISTORICAL_PLAN_FIELDS = [
  "name",
  "description",
  "duration",
  "price",
  "features",
];
const PLAN_SORT = { createdAt: -1, _id: -1 };

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializePlan = (plan) => ({
  id: String(plan._id),
  name: plan.name,
  description: plan.description ?? null,
  duration: plan.duration,
  price: plan.price,
  features: Array.isArray(plan.features) ? [...plan.features] : [],
  isActive: plan.isActive === true,
  createdAt: plan.createdAt,
  updatedAt: plan.updatedAt,
});

const areValuesEqual = (first, second) => {
  if (Array.isArray(first) && Array.isArray(second)) {
    return first.length === second.length
      && first.every((value, index) => value === second[index]);
  }

  return first === second;
};

const throwDuplicatePlanError = (error) => {
  if (error?.code === 11000) {
    throw new ApiError(
      409,
      "A membership plan with this name already exists for this gym."
    );
  }

  throw error;
};

export const createMembershipPlansService = ({
  GymModel = Gym,
  MembershipModel = Membership,
  MembershipPlanModel = MembershipPlan,
} = {}) => {
  const getOwnedGymIds = async (ownerId) => {
    if (!ownerId) {
      throw new ApiError(401, "Authentication required.");
    }

    const gyms = await GymModel.find({ owner: ownerId })
      .select("_id")
      .lean();

    return gyms.map((gym) => gym._id);
  };

  const getOwnedPlan = async (ownerId, planId) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(404, "Membership plan not found.");
    }

    const plan = await MembershipPlanModel.findOne({
      _id: planId,
      gym: { $in: gymIds },
    })
      .select(`${SAFE_PLAN_PROJECTION} gym`)
      .lean();

    if (!plan) {
      throw new ApiError(404, "Membership plan not found.");
    }

    return plan;
  };

  const listPlans = async (ownerId, filters) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const pagination = {
      page: filters.page,
      limit: filters.limit,
      total: 0,
      totalPages: 0,
    };

    if (gymIds.length === 0) {
      return { plans: [], pagination };
    }

    const query = { gym: { $in: gymIds } };

    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive;
    }

    if (filters.search) {
      const searchPattern = new RegExp(escapeRegex(filters.search), "i");
      query.$or = [
        { name: searchPattern },
        { description: searchPattern },
      ];
    }

    const [total, plans] = await Promise.all([
      MembershipPlanModel.countDocuments(query),
      MembershipPlanModel.find(query)
        .select(SAFE_PLAN_PROJECTION)
        .sort(PLAN_SORT)
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .lean(),
    ]);

    return {
      plans: plans.map(serializePlan),
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  };

  const getPlanDetails = async (ownerId, planId) => {
    const plan = await getOwnedPlan(ownerId, planId);
    return { plan: serializePlan(plan) };
  };

  const createPlan = async (ownerId, planFields) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(409, "Create a gym before adding membership plans.");
    }

    if (gymIds.length !== 1) {
      throw new ApiError(
        409,
        "Plan creation requires a single gym context for this owner."
      );
    }

    try {
      const plan = await MembershipPlanModel.create({
        ...planFields,
        gym: gymIds[0],
      });

      return { plan: serializePlan(plan) };
    } catch (error) {
      throwDuplicatePlanError(error);
    }
  };

  const updatePlan = async (ownerId, planId, planFields) => {
    const plan = await getOwnedPlan(ownerId, planId);
    const hasMemberships = Boolean(
      await MembershipModel.exists({
        membershipPlan: plan._id,
        gym: plan.gym,
      })
    );
    const changedHistoricalFields = HISTORICAL_PLAN_FIELDS.filter(
      (field) =>
        Object.hasOwn(planFields, field)
        && !areValuesEqual(plan[field], planFields[field])
    );

    if (hasMemberships && changedHistoricalFields.length > 0) {
      throw new ApiError(
        409,
        "Plan details cannot be changed after memberships reference this plan. Only availability can be changed."
      );
    }

    try {
      const updatedPlan = await MembershipPlanModel.findOneAndUpdate(
        { _id: plan._id, gym: plan.gym },
        { $set: planFields },
        { returnDocument: "after", runValidators: true }
      )
        .select(SAFE_PLAN_PROJECTION)
        .lean();

      if (!updatedPlan) {
        throw new ApiError(404, "Membership plan not found.");
      }

      return { plan: serializePlan(updatedPlan) };
    } catch (error) {
      throwDuplicatePlanError(error);
    }
  };

  return {
    listPlans,
    getPlanDetails,
    createPlan,
    updatePlan,
  };
};

const membershipPlansService = createMembershipPlansService();

export default membershipPlansService;
