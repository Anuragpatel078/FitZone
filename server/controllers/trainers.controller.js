import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import trainersService from "../services/trainers.service.js";

export const listTrainers = asyncHandler(async (req, res) => {
  const data = await trainersService.listTrainers(
    req.user.id,
    req.trainerListQuery
  );

  res.status(200).json(
    new ApiResponse(200, data, "Trainers retrieved successfully.")
  );
});

export const getTrainerDetails = asyncHandler(async (req, res) => {
  const data = await trainersService.getTrainerDetails(
    req.user.id,
    req.trainerId
  );

  res.status(200).json(
    new ApiResponse(200, data, "Trainer retrieved successfully.")
  );
});

export const createTrainer = asyncHandler(async (req, res) => {
  const data = await trainersService.createTrainer(
    req.user.id,
    req.trainerCreate
  );

  res.status(201).json(
    new ApiResponse(201, data, "Trainer created successfully.")
  );
});

export const updateTrainer = asyncHandler(async (req, res) => {
  const data = await trainersService.updateTrainer(
    req.user.id,
    req.trainerId,
    req.trainerUpdate
  );

  res.status(200).json(
    new ApiResponse(200, data, "Trainer updated successfully.")
  );
});

export const updateTrainerStatus = asyncHandler(async (req, res) => {
  const data = await trainersService.updateTrainerStatus(
    req.user.id,
    req.trainerId,
    req.trainerStatusUpdate
  );

  res.status(200).json(
    new ApiResponse(200, data, "Trainer status updated successfully.")
  );
});
