import mongoose from "mongoose";

const mediaAssetSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["cloudinary", "local"],
      required: true,
    },
    url: {
      type: String,
      required: true,
      unique: true,
      maxlength: 2048,
    },
    publicId: {
      type: String,
      required: true,
      maxlength: 512,
    },
    lifecycle: {
      type: String,
      enum: ["active", "deleting", "deleted"],
      default: "active",
      required: true,
    },
    pendingWrites: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },
    deletionToken: {
      type: String,
      default: null,
    },
    deletionLeaseUntil: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    context: {
      type: String,
      enum: ["profile", "gym", "trainer", "cms"],
      required: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    format: {
      type: String,
      enum: ["webp"],
      required: true,
    },
    bytes: {
      type: Number,
      min: 1,
      required: true,
    },
  },
  { timestamps: true }
);

mediaAssetSchema.index(
  { provider: 1, publicId: 1 },
  { unique: true }
);
mediaAssetSchema.index({ owner: 1, createdAt: -1 });
mediaAssetSchema.index({
  lifecycle: 1,
  pendingWrites: 1,
  provider: 1,
  createdAt: 1,
});
mediaAssetSchema.index({ lifecycle: 1, deletionLeaseUntil: 1 });

const MediaAsset = mongoose.model("MediaAsset", mediaAssetSchema);

export default MediaAsset;
