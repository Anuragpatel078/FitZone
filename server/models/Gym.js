import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, required: true, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    country: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { _id: false }
);

const gymSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Gym name is required"],
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    logo: {
      type: String,
      trim: true,
    },
    coverImage: {
      type: String,
      trim: true,
    },
    about: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    facilities: {
      type: [{ type: String, trim: true, maxlength: 100 }],
      default: [],
    },
    contactInfo: {
      phone: { type: String, trim: true, maxlength: 20 },
      email: {
        type: String,
        lowercase: true,
        trim: true,
        maxlength: 254,
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
      },
    },
    address: {
      type: addressSchema,
      required: [true, "Gym address is required"],
    },
    socialLinks: {
      website: { type: String, trim: true },
      facebook: { type: String, trim: true },
      instagram: { type: String, trim: true },
      youtube: { type: String, trim: true },
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Gym owner is required"],
      index: true,
    },
  },
  { timestamps: true }
);

gymSchema.index({ owner: 1, name: 1 }, { unique: true });

const Gym = mongoose.model("Gym", gymSchema);

export default Gym;
