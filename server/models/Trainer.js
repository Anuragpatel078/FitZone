import mongoose from "mongoose";

const trainerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Trainer name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      maxlength: 20,
    },
    profileImage: {
      type: String,
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, "Specialization is required"],
      trim: true,
      maxlength: 150,
    },
    experience: {
      type: Number,
      required: [true, "Experience is required"],
      min: [0, "Experience cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Experience must be a whole number of years",
      },
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    availability: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    gym: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gym",
      required: [true, "Gym is required"],
      index: true,
    },
  },
  { timestamps: true }
);

trainerSchema.index({ gym: 1, email: 1 }, { unique: true });
trainerSchema.index({ gym: 1, isActive: 1 });
trainerSchema.index({ gym: 1, isPublished: 1, isActive: 1 });

const Trainer = mongoose.model("Trainer", trainerSchema);

export default Trainer;
