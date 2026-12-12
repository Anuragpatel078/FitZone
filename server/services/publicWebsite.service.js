import Gym from "../models/Gym.js";
import ApiError from "../utils/ApiError.js";
import { createPublicGymScopeResolver } from "./publicGymScope.service.js";

const SAFE_WEBSITE_PROJECTION =
  "_id name websiteContent.aboutPublished websiteContent.aboutPublishedAt websiteContent.facilitiesPublished websiteContent.facilitiesPublishedAt";

const serializeAbout = (about) => ({
  headline: about.headline ?? "",
  introduction: about.introduction ?? "",
  description: about.description ?? "",
  mission: about.mission ?? "",
  imageUrl: about.imageUrl ?? null,
});

const serializeFacility = (facility) => ({
  id: String(facility._id),
  title: facility.title,
  description: facility.description ?? "",
  imageUrl: facility.imageUrl ?? null,
  displayOrder: Number.isSafeInteger(facility.displayOrder)
    ? facility.displayOrder
    : 0,
});

export const createPublicWebsiteService = ({
  GymModel = Gym,
} = {}) => {
  const getPublicGymId = createPublicGymScopeResolver({ GymModel });

  const getPublicWebsite = async () => {
    const gymId = await getPublicGymId();

    if (!gymId) {
      return {
        gymName: null,
        about: null,
        facilities: [],
      };
    }

    const gym = await GymModel.findOne({ _id: gymId })
      .select(SAFE_WEBSITE_PROJECTION)
      .lean();

    if (!gym) {
      throw new ApiError(503, "Public website content is unavailable.");
    }

    const content = gym.websiteContent ?? {};
    const about = content.aboutPublishedAt && content.aboutPublished
      ? serializeAbout(content.aboutPublished)
      : null;
    const facilities = (
      content.facilitiesPublishedAt
      && Array.isArray(content.facilitiesPublished)
        ? content.facilitiesPublished
        : []
    )
      .map(serializeFacility)
      .sort((left, right) =>
        left.displayOrder - right.displayOrder
        || left.id.localeCompare(right.id)
      );

    return {
      gymName: gym.name,
      about,
      facilities,
    };
  };

  return { getPublicWebsite };
};

const publicWebsiteService = createPublicWebsiteService();

export default publicWebsiteService;
