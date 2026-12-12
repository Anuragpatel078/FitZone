import Gym from "../models/Gym.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const SAFE_USER_PROJECTION = "name email phone profileImage";
const SAFE_GYM_PROJECTION = [
  "_id",
  "name",
  "description",
  "about",
  "logo",
  "coverImage",
  "contactInfo.email",
  "contactInfo.phone",
  "address",
  "socialLinks",
  "facilities",
].join(" ");

const serializeProfile = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  phone: user.phone ?? null,
  profileImage: user.profileImage ?? null,
});

const serializeGymChoice = (gym) => ({
  id: String(gym._id),
  name: gym.name,
});

const serializeGym = (gym) => ({
  id: String(gym._id),
  name: gym.name,
  description: gym.description ?? null,
  about: gym.about ?? null,
  logo: gym.logo ?? null,
  coverImage: gym.coverImage ?? null,
  contactInfo: {
    email: gym.contactInfo?.email ?? null,
    phone: gym.contactInfo?.phone ?? null,
  },
  address: {
    line1: gym.address?.line1 ?? "",
    line2: gym.address?.line2 ?? null,
    city: gym.address?.city ?? "",
    state: gym.address?.state ?? "",
    postalCode: gym.address?.postalCode ?? "",
    country: gym.address?.country ?? "",
  },
  socialLinks: {
    website: gym.socialLinks?.website ?? null,
    facebook: gym.socialLinks?.facebook ?? null,
    instagram: gym.socialLinks?.instagram ?? null,
    youtube: gym.socialLinks?.youtube ?? null,
  },
  facilities: Array.isArray(gym.facilities) ? gym.facilities : [],
});

const requireOwnerId = (ownerId) => {
  if (!ownerId) {
    throw new ApiError(401, "Authentication required.");
  }
};

const translateGymDuplicateError = (error) => {
  if (error?.code === 11000) {
    throw new ApiError(
      409,
      "A gym with this name already exists in your account."
    );
  }

  throw error;
};

export const createSettingsService = ({
  GymModel = Gym,
  UserModel = User,
} = {}) => {
  const getOverview = async (ownerId) => {
    requireOwnerId(ownerId);
    const [user, gyms] = await Promise.all([
      UserModel.findOne({ _id: ownerId, role: "owner" })
        .select(SAFE_USER_PROJECTION)
        .lean(),
      GymModel.find({ owner: ownerId })
        .select("_id name")
        .sort({ name: 1, _id: 1 })
        .lean(),
    ]);

    if (!user) {
      throw new ApiError(401, "Authentication required.");
    }

    return {
      profile: serializeProfile(user),
      gyms: gyms.map(serializeGymChoice),
    };
  };

  const getGymSettings = async (ownerId, gymId) => {
    requireOwnerId(ownerId);
    const gym = await GymModel.findOne({
      _id: gymId,
      owner: ownerId,
    })
      .select(SAFE_GYM_PROJECTION)
      .lean();

    if (!gym) {
      throw new ApiError(404, "Gym settings were not found.");
    }

    return { gym: serializeGym(gym) };
  };

  const updateProfile = async (ownerId, profileFields) => {
    requireOwnerId(ownerId);
    const user = await UserModel.findOneAndUpdate(
      { _id: ownerId, role: "owner" },
      { $set: profileFields },
      { new: true, runValidators: true }
    )
      .select(SAFE_USER_PROJECTION)
      .lean();

    if (!user) {
      throw new ApiError(401, "Authentication required.");
    }

    return { profile: serializeProfile(user) };
  };

  const updateGymSettings = async (ownerId, gymId, fields) => {
    requireOwnerId(ownerId);

    try {
      const gym = await GymModel.findOneAndUpdate(
        { _id: gymId, owner: ownerId },
        { $set: fields },
        { new: true, runValidators: true }
      )
        .select(SAFE_GYM_PROJECTION)
        .lean();

      if (!gym) {
        throw new ApiError(404, "Gym settings were not found.");
      }

      return { gym: serializeGym(gym) };
    } catch (error) {
      translateGymDuplicateError(error);
    }
  };

  return {
    getOverview,
    getGymSettings,
    updateProfile,
    updateGymSettings,
  };
};

const settingsService = createSettingsService();

export default settingsService;
