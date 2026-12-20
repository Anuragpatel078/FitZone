import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import env from "../config/env.js";
import {
  cloudinaryFailureDetails,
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
const DELETION_LEASE_MS = 60_000;

const activeAssetFilter = () => ({
  $or: [
    { lifecycle: "active" },
    { lifecycle: { $exists: false } },
  ],
});

const noPendingWritesFilter = () => ({
  $or: [
    { pendingWrites: 0 },
    { pendingWrites: { $exists: false } },
  ],
});

export const hasMediaReference = async (url, {
  GymModel,
  TrainerModel,
  UserModel,
  session,
}) => {
  const withSession = (query) => (
    session && typeof query.session === "function"
      ? query.session(session)
      : query
  );
  const gymImagePaths = [
    "logo",
    "coverImage",
    "websiteContent.aboutDraft.imageUrl",
    "websiteContent.aboutPublished.imageUrl",
    "websiteContent.facilitiesDraft.imageUrl",
    "websiteContent.facilitiesPublished.imageUrl",
  ];
  const [user, trainer, gym] = await Promise.all([
    withSession(UserModel.exists({ profileImage: url })),
    withSession(TrainerModel.exists({ profileImage: url })),
    withSession(GymModel.exists({
      $or: gymImagePaths.map((imagePath) => ({ [imagePath]: url })),
    })),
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

const isSecureImageUrl = (value) => {
  if (typeof value !== "string" || !value.startsWith("https://")) return false;
  const url = URL.parse(value);
  return Boolean(url?.hostname && !url.username && !url.password);
};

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
  isReferenced = (url, session) => hasMediaReference(url, {
    GymModel,
    TrainerModel,
    UserModel,
    session,
  }),
  logger = console,
  now = () => Date.now(),
} = {}) => {
  const withMediaReferences = async (urls, write) => {
    const candidates = [...new Set(urls.filter(
      (url) => typeof url === "string" && url
    ))];

    if (candidates.length === 0) {
      return write();
    }

    const assets = await MediaAssetModel.find({
      url: { $in: candidates },
    })
      .select("_id lifecycle")
      .lean();

    if (assets.length === 0) {
      return write();
    }

    if (assets.some((asset) => asset.lifecycle !== undefined
      && asset.lifecycle !== "active")) {
      throw new ApiError(
        409,
        "This image is being deleted and cannot be assigned."
      );
    }

    const reservedAssetIds = [];

    try {
      for (const asset of assets) {
        const reservation = await MediaAssetModel.updateOne(
          {
            _id: asset._id,
            ...activeAssetFilter(),
          },
          { $inc: { pendingWrites: 1 } }
        );

        if (reservation.matchedCount !== 1) {
          throw new ApiError(
            409,
            "This image is being deleted and cannot be assigned."
          );
        }

        reservedAssetIds.push(asset._id);
      }

      return await write();
    } finally {
      if (reservedAssetIds.length > 0) {
        try {
          await MediaAssetModel.updateMany(
            {
              _id: { $in: reservedAssetIds },
              pendingWrites: { $gt: 0 },
            },
            { $inc: { pendingWrites: -1 } }
          );
        } catch {
          logger.error("Media reference reservation cleanup failed.");
        }
      }
    }
  };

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
    } catch (error) {
      logger.error("Cloudinary image upload failed.", cloudinaryFailureDetails(error));
      throw new ApiError(
        502,
        "Image storage is temporarily unavailable. Please try again."
      );
    }

    const hasPublicId = typeof result?.public_id === "string"
      && result.public_id.trim().length > 0;
    if (!hasPublicId || !isSecureImageUrl(result.secure_url)) {
      if (hasPublicId) {
        try {
          await cloudinaryDelete(result.public_id);
        } catch (error) {
          logger.error(
            "Cloudinary cleanup after upload failure failed.",
            cloudinaryFailureDetails(error)
          );
        }
      }

      logger.error("Cloudinary returned an invalid image result.", {
        category: "invalid_response",
        httpStatus: null,
      });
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

  const claimDeletion = async (asset, ownerId) => {
    const currentTime = now();
    const token = crypto.randomUUID();
    const ownerFilter = ownerId ? { owner: ownerId } : {};
    const lifecycleFilter = asset.lifecycle === "deleting"
      ? {
        lifecycle: "deleting",
        deletionLeaseUntil: { $lte: new Date(currentTime) },
      }
      : activeAssetFilter();
    const filter = {
      _id: asset._id,
      ...ownerFilter,
      $and: [
        lifecycleFilter,
        noPendingWritesFilter(),
      ],
    };
    const claimed = await MediaAssetModel.findOneAndUpdate(
      filter,
      {
        $set: {
          lifecycle: "deleting",
          deletionToken: token,
          deletionLeaseUntil: new Date(currentTime + DELETION_LEASE_MS),
        },
      },
      { returnDocument: "after" }
    );

    if (claimed) {
      return { asset: claimed, token };
    }

    const current = await MediaAssetModel.findOne({
      _id: asset._id,
      ...ownerFilter,
    });

    if (!current) {
      throw new ApiError(404, "Image was not found.");
    }

    if (current.lifecycle === "deleted") {
      return { asset: current, alreadyDeleted: true };
    }

    return null;
  };

  const restoreActiveAsset = async (assetId, token) => {
    await MediaAssetModel.updateOne(
      {
        _id: assetId,
        lifecycle: "deleting",
        deletionToken: token,
      },
      {
        $set: { lifecycle: "active" },
        $unset: {
          deletionToken: 1,
          deletionLeaseUntil: 1,
        },
      }
    );
  };

  const markAssetDeleted = async (assetId, token) => {
    const result = await MediaAssetModel.updateOne(
      {
        _id: assetId,
        lifecycle: "deleting",
        deletionToken: token,
      },
      {
        $set: {
          lifecycle: "deleted",
          deletedAt: new Date(now()),
        },
        $unset: {
          deletionToken: 1,
          deletionLeaseUntil: 1,
        },
      }
    );

    if (result.matchedCount !== 1) {
      throw new Error("Media deletion state could not be recorded.");
    }
  };

  const deleteAsset = async (
    asset,
    { ownerId, isCleanup = false, onCleanupFailure } = {}
  ) => {
    if (asset.lifecycle === "deleted") {
      return true;
    }

    const claim = await claimDeletion(asset, ownerId);

    if (!claim) {
      if (isCleanup) {
        return false;
      }

      throw new ApiError(
        409,
        "This image is being updated or deleted. Please try again."
      );
    }

    if (claim.alreadyDeleted) {
      return true;
    }

    const { asset: claimedAsset, token } = claim;
    let referenced;

    try {
      referenced = await isReferenced(claimedAsset.url);
    } catch (error) {
      try {
        await restoreActiveAsset(claimedAsset._id, token);
      } catch {
        logger.error("Media deletion state recovery failed.");
      }
      throw error;
    }

    if (referenced) {
      await restoreActiveAsset(claimedAsset._id, token);
      if (isCleanup) {
        return false;
      }
      throw new ApiError(
        409,
        "This image is still in use and cannot be deleted."
      );
    }

    try {
      await deleteStoredImage(claimedAsset);
      await markAssetDeleted(claimedAsset._id, token);
      return true;
    } catch {
      try {
        await MediaAssetModel.updateOne(
          {
            _id: claimedAsset._id,
            lifecycle: "deleting",
            deletionToken: token,
          },
          { $set: { deletionLeaseUntil: new Date(now()) } }
        );
      } catch {
        logger.error("Media deletion retry state could not be recorded.");
      }

      logger.error("Stored image deletion failed.");
      if (isCleanup) {
        if (typeof onCleanupFailure === "function") {
          onCleanupFailure();
        }
        return false;
      }
      throw new ApiError(
        502,
        "The image could not be deleted. Please try again."
      );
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

    await deleteAsset(asset, { ownerId: userId });
    return { deleted: true };
  };

  const cleanupReplacedImages = async (urls = []) => {
    const candidates = [...new Set(urls.filter(
      (url) => typeof url === "string" && url
    ))];

    for (const url of candidates) {
      try {
        const asset = await MediaAssetModel.findOne({ url });

        if (!asset || asset.lifecycle === "deleted") {
          continue;
        }

        await deleteAsset(asset, { isCleanup: true });
      } catch {
        logger.error("Orphaned image cleanup failed.");
      }
    }
  };

  const runAbandonedCleanup = async ({
    dryRun = false,
    minAgeMs = 30 * 24 * 60 * 60 * 1000,
    batchLimit = 50,
  } = {}) => {
    const normalizedAge = Number.isSafeInteger(minAgeMs)
      && minAgeMs >= 60 * 60 * 1000
      ? minAgeMs
      : 30 * 24 * 60 * 60 * 1000;
    const normalizedBatch = Number.isSafeInteger(batchLimit)
      && batchLimit >= 1
      ? Math.min(batchLimit, 500)
      : 50;
    const currentTime = new Date(now());
    const cutoff = new Date(currentTime.getTime() - normalizedAge);

    const filter = {
      provider: "cloudinary",
      createdAt: { $lte: cutoff },
      $and: [
        noPendingWritesFilter(),
        {
          $or: [
            { lifecycle: "active" },
            {
              lifecycle: "deleting",
              deletionLeaseUntil: { $lte: currentTime },
            },
          ],
        },
      ],
    };

    // Keep the deletion budget independent of the number of referenced assets.
    async function* candidates() {
      let cursor;
      while (true) {
        const page = await MediaAssetModel.find(cursor ? {
          ...filter,
          $or: [
            { createdAt: { $lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
          ],
        } : filter)
          .select("_id owner provider url publicId lifecycle pendingWrites createdAt deletionLeaseUntil")
          .sort({ createdAt: -1, _id: -1 })
          .limit(normalizedBatch)
          .lean();
        yield* page;
        cursor = page.at(-1);
        if (page.length < normalizedBatch || !cursor?.createdAt) return;
      }
    }

    const report = {
      dryRun: dryRun === true,
      examined: 0,
      eligible: 0,
      deleted: 0,
      referenced: 0,
      failed: 0,
      skipped: 0,
      assets: [],
    };

    for await (const asset of candidates()) {
      report.examined += 1;
      if (asset.lifecycle === "deleted") {
        report.skipped += 1;
        continue;
      }

      let referenced;
      try {
        referenced = await isReferenced(asset.url);
      } catch {
        report.failed += 1;
        report.assets.push({
          id: String(asset._id),
          outcome: "reference-check-failed",
        });
        continue;
      }

      if (referenced) {
        report.referenced += 1;
        report.assets.push({
          id: String(asset._id),
          outcome: "referenced",
        });
        continue;
      }

      report.eligible += 1;
      report.assets.push({
        id: String(asset._id),
        outcome: dryRun === true ? "would-delete" : "unconfirmed",
      });

      if (dryRun === true) {
        if (report.eligible >= normalizedBatch) break;
        continue;
      }

      try {
        let providerFailed = false;
        const deleted = await deleteAsset(asset, {
          isCleanup: true,
          onCleanupFailure: () => {
            providerFailed = true;
          },
        });
        if (deleted) {
          report.deleted += 1;
          const entry = report.assets.find(
            (item) => item.id === String(asset._id)
          );
          if (entry) {
            entry.outcome = "deleted";
          }
        } else if (providerFailed) {
          report.failed += 1;
          const entry = report.assets.find(
            (item) => item.id === String(asset._id)
          );
          if (entry) {
            entry.outcome = "failed";
          }
        } else {
          report.skipped += 1;
          const entry = report.assets.find(
            (item) => item.id === String(asset._id)
          );
          if (entry) {
            entry.outcome = "skipped";
          }
        }
      } catch {
        report.failed += 1;
        const entry = report.assets.find(
          (item) => item.id === String(asset._id)
        );
        if (entry) {
          entry.outcome = "failed";
        }
      }
      if (report.eligible >= normalizedBatch) break;
    }

    return report;
  };

  return {
    uploadImage,
    deleteImage,
    cleanupReplacedImages,
    runAbandonedCleanup,
    withMediaReferences,
  };
};

const mediaService = createMediaService();

export default mediaService;
