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

const MediaAsset = mongoose.model("MediaAsset", mediaAssetSchema);

export default MediaAsset;
