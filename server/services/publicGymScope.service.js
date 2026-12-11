import Gym from "../models/Gym.js";
import ApiError from "../utils/ApiError.js";

export const createPublicGymScopeResolver = ({
  GymModel = Gym,
} = {}) => async () => {
  const gyms = await GymModel.find({})
    .select("_id")
    .limit(2)
    .lean();

  if (gyms.length > 1) {
    throw new ApiError(
      409,
      "The public membership catalog is not configured."
    );
  }

  return gyms[0]?._id ?? null;
};
