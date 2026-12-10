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
      validate: {
        validator: Number.isInteger,
        message: 'Duration in months must be a whole number',
      },
    },
    price: {
      type: Number,
      required: [true, 'Please add a price'],
      min: [0, 'Price cannot be negative'],
    },
    description: {
      type: String,
      required: [true, 'Please add a description'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    features: {
      type: [String],
      required: [true, 'Please add at least one feature'],
      set: (items) =>
        Array.isArray(items)
          ? items.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean)
          : [],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length > 0;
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
