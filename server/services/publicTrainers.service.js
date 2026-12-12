import Trainer from "../models/Trainer.js";
import { createPublicGymScopeResolver } from "./publicGymScope.service.js";

const SAFE_PUBLIC_TRAINER_PROJECTION =
  "name specialization experience bio profileImage availability isActive isPublished";
const PUBLIC_TRAINER_SORT = { createdAt: -1, _id: -1 };

const serializePublicTrainer = (trainer) => ({
  id: String(trainer._id),
  name: trainer.name,
  specialization: trainer.specialization,
  experience: trainer.experience,
  bio: trainer.bio ?? null,
  profileImage: trainer.profileImage ?? null,
  availability: trainer.availability ?? null,
  isActive: true,
});

export const createPublicTrainersService = ({
  GymModel,
  TrainerModel = Trainer,
} = {}) => {
  const getPublicGymId = createPublicGymScopeResolver({ GymModel });

  const listPublicTrainers = async () => {
    const gymId = await getPublicGymId();

    if (!gymId) {
      return { trainers: [] };
    }

    const trainers = await TrainerModel.find({
      gym: gymId,
      isActive: true,
      isPublished: true,
    })
      .select(SAFE_PUBLIC_TRAINER_PROJECTION)
      .sort(PUBLIC_TRAINER_SORT)
      .lean();

    return { trainers: trainers.map(serializePublicTrainer) };
  };

  return { listPublicTrainers };
};

const publicTrainersService = createPublicTrainersService();

export default publicTrainersService;
