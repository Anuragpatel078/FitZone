import { isPayablePrice } from "../utils/price.js";
import mongoose from "mongoose";

const membershipPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Plan name is required"],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    duration: {
      type: Number,
      required: [true, "Duration is required"],
      min: [1, "Duration must be at least 1 day"],
      validate: {
        validator: Number.isInteger,
        message: "Duration must be a whole number of days",
      },
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      validate: [isPayablePrice, "Enter a positive price with at most two decimal places"],
    },
    features: {
      type: [{ type: String, trim: true, maxlength: 200 }],
      default: [],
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

membershipPlanSchema.index({ gym: 1, name: 1 }, { unique: true });
membershipPlanSchema.index({ gym: 1, isActive: 1 });
membershipPlanSchema.index({ gym: 1, isPublished: 1, isActive: 1 });

const MembershipPlan = mongoose.model(
  "MembershipPlan",
  membershipPlanSchema
);

export default MembershipPlan;
