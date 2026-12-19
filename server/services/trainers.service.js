import Gym from "../models/Gym.js";
import Trainer from "../models/Trainer.js";
import mediaService from "./media.service.js";
import ApiError from "../utils/ApiError.js";

const SAFE_TRAINER_PROJECTION =
  "name email phone profileImage specialization experience bio availability isActive gym createdAt updatedAt";
const TRAINER_SORT = { createdAt: -1, _id: -1 };

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeTrainer = (trainer) => ({
  id: String(trainer._id),
  name: trainer.name,
  email: trainer.email,
  phone: trainer.phone,
  profileImage: trainer.profileImage ?? null,
  specialization: trainer.specialization,
  experience: trainer.experience,
  bio: trainer.bio ?? null,
  availability: trainer.availability ?? null,
  isActive: trainer.isActive === true,
  gymId: String(trainer.gym),
  createdAt: trainer.createdAt,
  updatedAt: trainer.updatedAt,
});

const translateDuplicateEmailError = (error) => {
  if (error?.code === 11000) {
    throw new ApiError(
      409,
      "A trainer with this email already exists for this gym."
    );
  }

  throw error;
};

export const createTrainersService = ({
  GymModel = Gym,
  TrainerModel = Trainer,
  MediaService = { cleanupReplacedImages: async () => {} },
} = {}) => {
  const withMediaReferences = (urls, write) => (
    typeof MediaService.withMediaReferences === "function"
      ? MediaService.withMediaReferences(urls, write)
      : write()
  );

  const getOwnedGymIds = async (ownerId) => {
    if (!ownerId) {
      throw new ApiError(401, "Authentication required.");
    }

    const gyms = await GymModel.find({ owner: ownerId })
      .select("_id")
      .lean();

    return gyms.map((gym) => gym._id);
  };

  const getOwnedTrainer = async (ownerId, trainerId) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(404, "Trainer not found.");
    }

    const trainer = await TrainerModel.findOne({
      _id: trainerId,
      gym: { $in: gymIds },
    })
      .select(SAFE_TRAINER_PROJECTION)
      .lean();

    if (!trainer) {
      throw new ApiError(404, "Trainer not found.");
    }

    return trainer;
  };

  const listTrainers = async (ownerId, filters) => {
    const gymIds = await getOwnedGymIds(ownerId);
    const pagination = {
      page: filters.page,
      limit: filters.limit,
      total: 0,
      totalPages: 0,
    };

    if (gymIds.length === 0) {
      return { trainers: [], pagination };
    }

    const query = { gym: { $in: gymIds } };

    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive;
    }

    if (filters.search) {
      const searchPattern = new RegExp(escapeRegex(filters.search), "i");
      query.$or = [
        { name: searchPattern },
        { email: searchPattern },
        { phone: searchPattern },
        { specialization: searchPattern },
      ];
    }

    const [total, trainers] = await Promise.all([
      TrainerModel.countDocuments(query),
      TrainerModel.find(query)
        .select(SAFE_TRAINER_PROJECTION)
        .sort(TRAINER_SORT)
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .lean(),
    ]);

    return {
      trainers: trainers.map(serializeTrainer),
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  };

  const getTrainerDetails = async (ownerId, trainerId) => ({
    trainer: serializeTrainer(await getOwnedTrainer(ownerId, trainerId)),
  });

  const createTrainer = async (ownerId, trainerFields) => {
    const gymIds = await getOwnedGymIds(ownerId);

    if (gymIds.length === 0) {
      throw new ApiError(409, "Create a gym before adding trainers.");
    }

    if (gymIds.length !== 1) {
      throw new ApiError(
        409,
        "Trainer creation requires a single gym context for this owner."
      );
    }

    try {
      const trainer = await withMediaReferences(
        [trainerFields.profileImage],
        () => TrainerModel.create({
          ...trainerFields,
          gym: gymIds[0],
        })
      );

      return { trainer: serializeTrainer(trainer) };
    } catch (error) {
      translateDuplicateEmailError(error);
    }
  };

  const updateTrainer = async (ownerId, trainerId, trainerFields) => {
    const trainer = await getOwnedTrainer(ownerId, trainerId);

    try {
      const writeUpdate = () => TrainerModel.findOneAndUpdate(
        { _id: trainer._id, gym: trainer.gym },
        { $set: trainerFields },
        { returnDocument: "after", runValidators: true }
      )
        .select(SAFE_TRAINER_PROJECTION)
        .lean();
      const updatedTrainer = Object.hasOwn(trainerFields, "profileImage")
        ? await withMediaReferences(
          [trainerFields.profileImage],
          writeUpdate
        )
        : await writeUpdate();

      if (!updatedTrainer) {
        throw new ApiError(404, "Trainer not found.");
      }

      await MediaService.cleanupReplacedImages([trainer.profileImage]);
      return { trainer: serializeTrainer(updatedTrainer) };
    } catch (error) {
      translateDuplicateEmailError(error);
    }
  };

  const updateTrainerStatus = async (ownerId, trainerId, status) => {
    const trainer = await getOwnedTrainer(ownerId, trainerId);
    const updatedTrainer = await TrainerModel.findOneAndUpdate(
      { _id: trainer._id, gym: trainer.gym },
      { $set: status },
      { returnDocument: "after", runValidators: true }
    )
      .select(SAFE_TRAINER_PROJECTION)
      .lean();

    if (!updatedTrainer) {
      throw new ApiError(404, "Trainer not found.");
    }

    return { trainer: serializeTrainer(updatedTrainer) };
  };

  return {
    listTrainers,
    getTrainerDetails,
    createTrainer,
    updateTrainer,
    updateTrainerStatus,
  };
};

const trainersService = createTrainersService({ MediaService: mediaService });

export default trainersService;
