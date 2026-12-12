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

const websiteAboutSchema = new mongoose.Schema(
  {
    headline: { type: String, trim: true, maxlength: 150 },
    introduction: { type: String, trim: true, maxlength: 1000 },
    description: { type: String, trim: true, maxlength: 5000 },
    mission: { type: String, trim: true, maxlength: 2000 },
    imageUrl: { type: String, trim: true, maxlength: 2048 },
  },
  { _id: false }
);

const websiteFacilitySchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Facility title is required"],
    trim: true,
    maxlength: 120,
  },
  description: { type: String, trim: true, maxlength: 1000 },
  imageUrl: { type: String, trim: true, maxlength: 2048 },
  displayOrder: {
    type: Number,
    min: 0,
    max: 10000,
    default: 0,
    validate: {
      validator: Number.isInteger,
      message: "Facility display order must be a whole number",
    },
  },
});

const websiteContentSchema = new mongoose.Schema(
  {
    aboutDraft: { type: websiteAboutSchema, default: undefined },
    aboutPublished: { type: websiteAboutSchema, default: undefined },
    aboutPublishedAt: { type: Date, default: null },
    facilitiesDraft: {
      type: [websiteFacilitySchema],
      default: undefined,
    },
    facilitiesPublished: {
      type: [websiteFacilitySchema],
      default: undefined,
    },
    facilitiesPublishedAt: { type: Date, default: null },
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
    websiteContent: {
      type: websiteContentSchema,
      default: undefined,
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
