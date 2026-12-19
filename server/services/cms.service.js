import Gym from "../models/Gym.js";
import MembershipPlan from "../models/MembershipPlan.js";
import Trainer from "../models/Trainer.js";
import mediaService from "./media.service.js";
import ApiError from "../utils/ApiError.js";

const SAFE_GYM_PROJECTION = [
  "_id",
  "name",
  "description",
  "about",
  "coverImage",
  "facilities",
  "websiteContent",
].join(" ");
const SAFE_TRAINER_PROJECTION =
  "name specialization experience bio profileImage availability isActive isPublished";
const SAFE_PLAN_PROJECTION =
  "name description duration price features isActive isPublished";
const CMS_SORT = { createdAt: -1, _id: -1 };

const serializeAboutContent = (content = {}) => ({
  headline: content.headline ?? "",
  introduction: content.introduction ?? "",
  description: content.description ?? "",
  mission: content.mission ?? "",
  imageUrl: content.imageUrl ?? null,
});

const serializeFacility = (facility, index) => ({
  id: facility._id ? String(facility._id) : null,
  title: facility.title ?? "",
  description: facility.description ?? "",
  imageUrl: facility.imageUrl ?? null,
  displayOrder: Number.isSafeInteger(facility.displayOrder)
    ? facility.displayOrder
    : index,
});

const fallbackAboutDraft = (gym) => ({
  headline: gym.name ?? "",
  introduction: gym.description ?? "",
  description: gym.about ?? "",
  mission: "",
  imageUrl: gym.coverImage ?? null,
});

const fallbackFacilitiesDraft = (gym) => (
  Array.isArray(gym.facilities)
    ? gym.facilities.map((title, index) => ({
      id: null,
      title,
      description: "",
      imageUrl: null,
      displayOrder: index,
    }))
    : []
);

const normalizeAbout = (content) => ({
  headline: content.headline ?? "",
  introduction: content.introduction ?? "",
  description: content.description ?? "",
  mission: content.mission ?? "",
  imageUrl: content.imageUrl ?? null,
});

const normalizeFacilities = (facilities) => facilities.map((item, index) => ({
  title: item.title ?? "",
  description: item.description ?? "",
  imageUrl: item.imageUrl ?? null,
  displayOrder: Number.isSafeInteger(item.displayOrder)
    ? item.displayOrder
    : index,
}));

const serializeAboutSection = (gym) => {
  const content = gym.websiteContent ?? {};
  const draft = content.aboutDraft
    ? serializeAboutContent(content.aboutDraft)
    : fallbackAboutDraft(gym);
  const published = content.aboutPublishedAt && content.aboutPublished
    ? serializeAboutContent(content.aboutPublished)
    : null;
  const isPublished = Boolean(published);

  return {
    status: isPublished ? "published" : "draft",
    hasUnpublishedChanges: isPublished
      && JSON.stringify(normalizeAbout(draft))
        !== JSON.stringify(normalizeAbout(published)),
    publishedAt: content.aboutPublishedAt ?? null,
    draft,
    published,
  };
};

const serializeFacilitiesSection = (gym) => {
  const content = gym.websiteContent ?? {};
  const draft = Array.isArray(content.facilitiesDraft)
    ? content.facilitiesDraft.map(serializeFacility)
    : fallbackFacilitiesDraft(gym);
  const published = content.facilitiesPublishedAt
    && Array.isArray(content.facilitiesPublished)
    ? content.facilitiesPublished.map(serializeFacility)
    : null;
  const isPublished = Boolean(published);

  return {
    status: isPublished ? "published" : "draft",
    hasUnpublishedChanges: isPublished
      && JSON.stringify(normalizeFacilities(draft))
        !== JSON.stringify(normalizeFacilities(published)),
    publishedAt: content.facilitiesPublishedAt ?? null,
    draft,
    published,
  };
};

const serializeCmsGym = (gym) => ({
  gym: {
    id: String(gym._id),
    name: gym.name,
  },
  sections: {
    about: serializeAboutSection(gym),
    facilities: serializeFacilitiesSection(gym),
  },
});

const serializeTrainer = (trainer) => ({
  id: String(trainer._id),
  name: trainer.name,
  specialization: trainer.specialization,
  experience: trainer.experience,
  bio: trainer.bio ?? null,
  profileImage: trainer.profileImage ?? null,
  availability: trainer.availability ?? null,
  isActive: trainer.isActive === true,
  isPublished: trainer.isPublished === true,
});

const serializePlan = (plan) => ({
  id: String(plan._id),
  name: plan.name,
  description: plan.description ?? null,
  duration: plan.duration,
  price: plan.price,
  features: Array.isArray(plan.features) ? [...plan.features] : [],
  isActive: plan.isActive === true,
  isPublished: plan.isPublished === true,
});

const requireOwnerId = (ownerId) => {
  if (!ownerId) {
    throw new ApiError(401, "Authentication required.");
  }
};

export const createCmsService = ({
  GymModel = Gym,
  MembershipPlanModel = MembershipPlan,
  TrainerModel = Trainer,
  now = () => new Date(),
  MediaService = { cleanupReplacedImages: async () => {} },
} = {}) => {
  const withMediaReferences = (urls, write) => (
    typeof MediaService.withMediaReferences === "function"
      ? MediaService.withMediaReferences(urls, write)
      : write()
  );

  const getOwnedGym = async (ownerId, gymId) => {
    requireOwnerId(ownerId);
    const gym = await GymModel.findOne({ _id: gymId, owner: ownerId })
      .select(SAFE_GYM_PROJECTION)
      .lean();

    if (!gym) {
      throw new ApiError(404, "Website content was not found.");
    }

    return gym;
  };

  const listOwnedGyms = async (ownerId) => {
    requireOwnerId(ownerId);
    const gyms = await GymModel.find({ owner: ownerId })
      .select("_id name")
      .sort({ name: 1, _id: 1 })
      .lean();

    return {
      gyms: gyms.map((gym) => ({
        id: String(gym._id),
        name: gym.name,
      })),
    };
  };

  const getCms = async (ownerId, gymId) => (
    serializeCmsGym(await getOwnedGym(ownerId, gymId))
  );

  const updateAbout = async (ownerId, gymId, { action, content }) => {
    const existingGym = await getOwnedGym(ownerId, gymId);
    const update = action === "unpublish"
      ? {
        $unset: {
          "websiteContent.aboutPublished": 1,
          "websiteContent.aboutPublishedAt": 1,
        },
      }
      : {
        $set: {
          "websiteContent.aboutDraft": content,
        },
      };

    if (action === "publish") {
      update.$set["websiteContent.aboutPublished"] = content;
      update.$set["websiteContent.aboutPublishedAt"] = new Date(now());
    }

    const gym = await withMediaReferences(
      [content?.imageUrl],
      () => GymModel.findOneAndUpdate(
        { _id: gymId, owner: ownerId },
        update,
        { returnDocument: "after", runValidators: true }
      )
        .select(SAFE_GYM_PROJECTION)
        .lean()
    );

    if (!gym) {
      throw new ApiError(404, "Website content was not found.");
    }

    await MediaService.cleanupReplacedImages([
      existingGym.websiteContent?.aboutDraft?.imageUrl,
      existingGym.websiteContent?.aboutPublished?.imageUrl,
    ]);
    return serializeCmsGym(gym);
  };

  const updateFacilities = async (ownerId, gymId, { action, facilities }) => {
    const existingGym = await getOwnedGym(ownerId, gymId);
    const update = action === "unpublish"
      ? {
        $unset: {
          "websiteContent.facilitiesPublished": 1,
          "websiteContent.facilitiesPublishedAt": 1,
        },
      }
      : {
        $set: {
          "websiteContent.facilitiesDraft": facilities,
        },
      };

    if (action === "publish") {
      update.$set["websiteContent.facilitiesPublished"] = facilities;
      update.$set["websiteContent.facilitiesPublishedAt"] = new Date(now());
    }

    const gym = await withMediaReferences(
      Array.isArray(facilities)
        ? facilities.map((facility) => facility.imageUrl)
        : [],
      () => GymModel.findOneAndUpdate(
        { _id: gymId, owner: ownerId },
        update,
        { returnDocument: "after", runValidators: true }
      )
        .select(SAFE_GYM_PROJECTION)
        .lean()
    );

    if (!gym) {
      throw new ApiError(404, "Website content was not found.");
    }

    const previousFacilityImages = [
      ...(existingGym.websiteContent?.facilitiesDraft ?? []),
      ...(existingGym.websiteContent?.facilitiesPublished ?? []),
    ].map((facility) => facility.imageUrl);
    await MediaService.cleanupReplacedImages(previousFacilityImages);
    return serializeCmsGym(gym);
  };

  const listCmsTrainers = async (ownerId, gymId, pagination) => {
    await getOwnedGym(ownerId, gymId);
    const query = { gym: gymId };
    const [total, trainers] = await Promise.all([
      TrainerModel.countDocuments(query),
      TrainerModel.find(query)
        .select(SAFE_TRAINER_PROJECTION)
        .sort(CMS_SORT)
        .skip((pagination.page - 1) * pagination.limit)
        .limit(pagination.limit)
        .lean(),
    ]);

    return {
      trainers: trainers.map(serializeTrainer),
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  };

  const listCmsPlans = async (ownerId, gymId, pagination) => {
    await getOwnedGym(ownerId, gymId);
    const query = { gym: gymId };
    const [total, plans] = await Promise.all([
      MembershipPlanModel.countDocuments(query),
      MembershipPlanModel.find(query)
        .select(SAFE_PLAN_PROJECTION)
        .sort(CMS_SORT)
        .skip((pagination.page - 1) * pagination.limit)
        .limit(pagination.limit)
        .lean(),
    ]);

    return {
      plans: plans.map(serializePlan),
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  };

  const updateTrainerPublication = async (
    ownerId,
    gymId,
    trainerId,
    isPublished
  ) => {
    await getOwnedGym(ownerId, gymId);
    const filter = { _id: trainerId, gym: gymId };

    if (isPublished) {
      filter.isActive = true;
    }

    const trainer = await TrainerModel.findOneAndUpdate(
      filter,
      { $set: { isPublished } },
      { returnDocument: "after", runValidators: true }
    )
      .select(SAFE_TRAINER_PROJECTION)
      .lean();

    if (!trainer) {
      const existing = await TrainerModel.findOne({
        _id: trainerId,
        gym: gymId,
      })
        .select("isActive")
        .lean();

      if (!existing) {
        throw new ApiError(404, "Trainer was not found in this gym.");
      }

      if (isPublished && existing.isActive !== true) {
        throw new ApiError(
          409,
          "Inactive trainers cannot be published."
        );
      }

      throw new ApiError(409, "Trainer publication could not be updated.");
    }

    return { trainer: serializeTrainer(trainer) };
  };

  const updatePlanPublication = async (
    ownerId,
    gymId,
    planId,
    isPublished
  ) => {
    await getOwnedGym(ownerId, gymId);
    const filter = { _id: planId, gym: gymId };

    if (isPublished) {
      filter.isActive = true;
      filter.price = { $gt: 0, $lte: Number.MAX_SAFE_INTEGER / 100 };
      filter.$expr = { $eq: ["$price", { $round: ["$price", 2] }] };
    }

    const plan = await MembershipPlanModel.findOneAndUpdate(
      filter,
      { $set: { isPublished } },
      { returnDocument: "after", runValidators: true }
    )
      .select(SAFE_PLAN_PROJECTION)
      .lean();

    if (!plan) {
      const existing = await MembershipPlanModel.findOne({
        _id: planId,
        gym: gymId,
      })
        .select("isActive")
        .lean();

      if (!existing) {
        throw new ApiError(404, "Membership plan was not found in this gym.");
      }

      if (isPublished && existing.isActive !== true) {
        throw new ApiError(
          409,
          "Unavailable membership plans cannot be published."
        );
      }

      throw new ApiError(409, "Check the plan price and availability before publishing.");
    }

    return { plan: serializePlan(plan) };
  };

  return {
    listOwnedGyms,
    getCms,
    updateAbout,
    updateFacilities,
    listCmsTrainers,
    listCmsPlans,
    updateTrainerPublication,
    updatePlanPublication,
  };
};

const cmsService = createCmsService({ MediaService: mediaService });

export default cmsService;
