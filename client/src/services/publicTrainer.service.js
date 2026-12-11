import { trainerProfiles } from '../data/trainerProfiles'

export const getPublicTrainers = async () =>
  trainerProfiles.filter((trainer) => trainer.isActive)
