import User from "../models/User.js";
import mediaService from "./media.service.js";
import ApiError from "../utils/ApiError.js";

const PROFILE_PROJECTION = "_id name email phone profileImage";

const serializeProfile = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  phone: user.phone ?? null,
  profileImage: user.profileImage ?? null,
});

export const createMemberProfileService = ({
  UserModel = User,
  MediaService = { cleanupReplacedImages: async () => {} },
} = {}) => {
  const withMediaReferences = (urls, write) => (
    typeof MediaService.withMediaReferences === "function"
      ? MediaService.withMediaReferences(urls, write)
      : write()
  );

  const requireMemberId = (memberId) => {
    if (!memberId) {
      throw new ApiError(401, "Authentication required.");
    }

    return memberId;
  };

  const getProfile = async (memberId) => {
    const authenticatedMemberId = requireMemberId(memberId);
    const member = await UserModel.findOne({
      _id: authenticatedMemberId,
      role: "user",
    })
      .select(PROFILE_PROJECTION)
      .lean();

    if (!member) {
      throw new ApiError(401, "Authentication required.");
    }

    return serializeProfile(member);
  };

  const updateProfile = async (memberId, profileInput) => {
    const authenticatedMemberId = requireMemberId(memberId);
    let previousProfileImage;

    if (Object.hasOwn(profileInput, "profileImage")) {
      const existingMember = await UserModel.findOne({
        _id: authenticatedMemberId,
        role: "user",
      })
        .select("profileImage")
        .lean();

      if (!existingMember) {
        throw new ApiError(401, "Authentication required.");
      }

      previousProfileImage = existingMember.profileImage;
    }

    const setFields = {};
    const unsetFields = {};

    for (const field of ["name", "phone", "profileImage"]) {
      if (!Object.hasOwn(profileInput, field)) {
        continue;
      }

      if (profileInput[field] === null) {
        unsetFields[field] = 1;
      } else {
        setFields[field] = profileInput[field];
      }
    }

    const update = {};
    if (Object.keys(setFields).length > 0) {
      update.$set = setFields;
    }
    if (Object.keys(unsetFields).length > 0) {
      update.$unset = unsetFields;
    }

    const writeUpdate = () => UserModel.findOneAndUpdate(
      {
        _id: authenticatedMemberId,
        role: "user",
      },
      update,
      {
        returnDocument: "after",
        runValidators: true,
      }
    )
      .select(PROFILE_PROJECTION)
      .lean();
    const member = Object.hasOwn(profileInput, "profileImage")
      ? await withMediaReferences([profileInput.profileImage], writeUpdate)
      : await writeUpdate();

    if (!member) {
      throw new ApiError(401, "Authentication required.");
    }

    await MediaService.cleanupReplacedImages([previousProfileImage]);
    return serializeProfile(member);
  };

  return {
    getProfile,
    updateProfile,
  };
};

const memberProfileService = createMemberProfileService({
  MediaService: mediaService,
});

export default memberProfileService;
