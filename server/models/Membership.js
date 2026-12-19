import mongoose from "mongoose";

const membershipSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      index: true,
    },
    gym: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gym",
      required: [true, "Gym is required"],
      index: true,
    },
    membershipPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MembershipPlan",
      required: [true, "Membership plan is required"],
      index: true,
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"],
      validate: {
        validator: function validateEndDate(value) {
          return value > this.get("startDate");
        },
        message: "End date must be after start date",
      },
    },
    status: {
      type: String,
      enum: ["pending", "active", "expired", "cancelled"],
      required: true,
      default: "pending",
    },
  },
  { timestamps: true }
);

membershipSchema.index({ user: 1, status: 1 });
membershipSchema.index({ gym: 1, status: 1 });
membershipSchema.index({ gym: 1, endDate: 1 });
membershipSchema.index({ gym: 1, user: 1, startDate: -1, _id: -1 });
membershipSchema.index(
  { user: 1, gym: 1, membershipPlan: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "pending" },
  }
);

const Membership = mongoose.model("Membership", membershipSchema);

export default Membership;
