import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import env from "../config/env.js";
import {
  deleteCloudinaryImage,
  uploadCloudinaryImage,
} from "../config/cloudinary.js";
import Gym from "../models/Gym.js";
import MediaAsset from "../models/MediaAsset.js";
import Trainer from "../models/Trainer.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

const uploadsDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../uploads"
);
const objectIdPattern = /^[a-f\d]{24}$/i;

export const hasMediaReference = async (url, {
  GymModel,
  TrainerModel,
  UserModel,
}) => {
  const gymImagePaths = [
    "logo",
    "coverImage",
    "websiteContent.aboutDraft.imageUrl",
    "websiteContent.aboutPublished.imageUrl",
    "websiteContent.facilitiesDraft.imageUrl",
    "websiteContent.facilitiesPublished.imageUrl",
  ];
  const [user, trainer, gym] = await Promise.all([
    UserModel.exists({ profileImage: url }),
    TrainerModel.exists({ profileImage: url }),
    GymModel.exists({
      $or: gymImagePaths.map((imagePath) => ({ [imagePath]: url })),
    }),
  ]);

  return Boolean(user || trainer || gym);
};

const createLocalImage = async (buffer) => {
  await fs.mkdir(uploadsDirectory, { recursive: true });
  const publicId = `${crypto.randomUUID()}.webp`;
  const filePath = path.resolve(uploadsDirectory, publicId);

  await fs.writeFile(filePath, buffer, { flag: "wx", mode: 0o640 });

  return {
    provider: "local",
    url: `/uploads/${publicId}`,
    publicId,
  };
};

const deleteLocalImage = async (publicId) => {
  if (!/^[\da-f-]{36}\.webp$/i.test(publicId)) {
    throw new Error("Invalid local media identifier.");
  }

  const filePath = path.resolve(uploadsDirectory, publicId);
  const relativePath = path.relative(uploadsDirectory, filePath);

  if (
    relativePath.startsWith("..")
    || path.isAbsolute(relativePath)
  ) {
    throw new Error("Invalid local media path.");
  }

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
};

const publicMedia = (asset) => ({
  id: String(asset._id),
  url: asset.url,
  format: asset.format,
  bytes: asset.bytes,
});

export const createMediaService = ({
  MediaAssetModel = MediaAsset,
  GymModel = Gym,
  TrainerModel = Trainer,
  UserModel = User,
  storage = env.MEDIA_STORAGE,
  cloudinaryUpload = uploadCloudinaryImage,
  cloudinaryDelete = deleteCloudinaryImage,
  localCreate = createLocalImage,
  localDelete = deleteLocalImage,
  isReferenced = (url) => hasMediaReference(url, {
    GymModel,
    TrainerModel,
    UserModel,
  }),
  logger = console,
} = {}) => {
  const authorizeContext = async ({
    context,
    resourceId,
    role,
    isEmailVerified,
    userId,
  }) => {
    if (!["owner", "user"].includes(role)) {
      throw new ApiError(403, "You are not allowed to upload images.");
    }

    if (context === "profile") {
      if (role === "user" && isEmailVerified !== true) {
        throw new ApiError(
          403,
          "Email verification is required to upload images."
        );
      }

      if (resourceId) {
        throw new ApiError(400, "Profile uploads cannot target another account.");
      }

      return null;
    }

    if (role !== "owner") {
      throw new ApiError(403, "You are not allowed to upload images here.");
    }

    if (!["gym", "trainer", "cms"].includes(context)) {
      throw new ApiError(400, "Choose a supported image destination.");
    }

    if (context === "trainer" && !resourceId) {
      const gyms = await GymModel.find({ owner: userId })
        .select("_id")
        .lean();

      if (gyms.length !== 1) {
        throw new ApiError(
          409,
          "A single gym must be configured before uploading trainer images."
        );
      }

      return null;
    }

    if (!resourceId || !objectIdPattern.test(resourceId)) {
      throw new ApiError(400, "The image destination is invalid.");
    }

    if (context === "trainer") {
      const gyms = await GymModel.find({ owner: userId })
        .select("_id")
        .lean();
      const trainer = gyms.length
        ? await TrainerModel.exists({
          _id: resourceId,
          gym: { $in: gyms.map((gym) => gym._id) },
        })
        : null;

      if (!trainer) {
        throw new ApiError(404, "Trainer was not found.");
      }

      return resourceId;
    }

    const gym = await GymModel.exists({
      _id: resourceId,
      owner: userId,
    });

    if (!gym) {
      throw new ApiError(404, "Gym was not found.");
    }

    return resourceId;
  };

  const storeImage = async (image) => {
    if (storage === "local") {
      return localCreate(image.buffer);
    }

    let result;
    try {
      result = await cloudinaryUpload(image.buffer);
    } catch {
      logger.error("Cloudinary image upload failed.");
      throw new ApiError(
        502,
        "Image storage is temporarily unavailable. Please try again."
      );
    }

    if (
      typeof result?.secure_url !== "string"
      || !result.secure_url.startsWith("https://")
      || typeof result.public_id !== "string"
      || !result.public_id
    ) {
      if (typeof result?.public_id === "string" && result.public_id) {
        try {
          await cloudinaryDelete(result.public_id);
        } catch {
          logger.error("Cloudinary cleanup after upload failure failed.");
        }
      }

      logger.error("Cloudinary returned an invalid image result.");
      throw new ApiError(
        502,
        "Image storage is temporarily unavailable. Please try again."
      );
    }

    return {
      provider: "cloudinary",
      url: result.secure_url,
      publicId: result.public_id,
    };
  };

  const deleteStoredImage = async (asset) => {
    if (asset.provider === "local") {
      await localDelete(asset.publicId);
      return;
    }

    const result = await cloudinaryDelete(asset.publicId);

    if (!["ok", "not found"].includes(result?.result)) {
      throw new Error("Cloudinary deletion was not confirmed.");
    }
  };

  const uploadImage = async ({
    userId,
    role,
    isEmailVerified,
    context,
    resourceId,
    image,
  }) => {
    if (!userId || !image?.buffer || image.format !== "webp") {
      throw new ApiError(400, "Invalid image upload.");
    }

    const authorizedResourceId = await authorizeContext({
      context,
      resourceId,
      role,
      isEmailVerified,
      userId,
    });
    const stored = await storeImage(image);
    let asset;

    try {
      asset = await MediaAssetModel.create({
        owner: userId,
        provider: stored.provider,
        url: stored.url,
        publicId: stored.publicId,
        context,
        resourceId: authorizedResourceId,
        format: "webp",
        bytes: image.bytes,
      });
    } catch {
      try {
        if (stored.provider === "local") {
          await localDelete(stored.publicId);
        } else {
          await cloudinaryDelete(stored.publicId);
        }
      } catch {
        logger.error("Image cleanup after registry failure failed.");
      }

      logger.error("Media registry write failed.");
      throw new ApiError(
        500,
        "The image could not be saved. Please try again."
      );
    }

    return { media: publicMedia(asset) };
  };

  const deleteImage = async ({ userId, mediaId }) => {
    const asset = await MediaAssetModel.findOne({
      _id: mediaId,
      owner: userId,
    });

    if (!asset) {
      throw new ApiError(404, "Image was not found.");
    }

    if (await isReferenced(asset.url)) {
      throw new ApiError(
        409,
        "This image is still in use and cannot be deleted."
      );
    }

    try {
      await deleteStoredImage(asset);
    } catch {
      logger.error("Stored image deletion failed.");
      throw new ApiError(
        502,
        "The image could not be deleted. Please try again."
      );
    }

    await MediaAssetModel.deleteOne({ _id: asset._id });
    return { deleted: true };
  };

  const cleanupReplacedImages = async (urls = []) => {
    const candidates = [...new Set(urls.filter(
      (url) => typeof url === "string" && url
    ))];

    for (const url of candidates) {
      try {
        if (await isReferenced(url)) {
          continue;
        }

        const asset = await MediaAssetModel.findOne({ url });

        if (!asset) {
          continue;
        }

        await deleteStoredImage(asset);
        await MediaAssetModel.deleteOne({ _id: asset._id });
      } catch {
        logger.error("Orphaned image cleanup failed.");
      }
    }
  };

  return {
    uploadImage,
    deleteImage,
    cleanupReplacedImages,
  };
};

const mediaService = createMediaService();

export default mediaService;
