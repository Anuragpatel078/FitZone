const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a plan name'],
      trim: true,
      maxlength: [50, 'Plan name cannot exceed 50 characters'],
    },
    durationInMonths: {
      type: Number,
      required: [true, 'Please add duration in months'],
      min: [1, 'Duration must be at least 1 month'],
      max: [24, 'Duration cannot exceed 24 months'],
    },
    price: {
      type: Number,
      required: [true, 'Please add a price'],
      min: [0, 'Price cannot be negative'],
    },
    description: {
      type: String,
      required: [true, 'Please add a description'],
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    features: {
      type: [String],
      required: [true, 'Please add at least one feature'],
      validate: {
        validator: function (v) {
          return v.length > 0;
        },
        message: 'At least one feature is required',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

planSchema.index({ name: 1 }, { unique: true });
planSchema.index({ isActive: 1, durationInMonths: 1 });

module.exports = mongoose.model('Plan', planSchema);