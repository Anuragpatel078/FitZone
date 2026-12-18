import mongoose from "mongoose";

const invoiceAddressSchema = new mongoose.Schema(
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

const billingSnapshotSchema = new mongoose.Schema(
  {
    billedTo: {
      name: { type: String, required: true, trim: true, maxlength: 100 },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 254,
      },
      phone: { type: String, trim: true, maxlength: 20 },
    },
    billedBy: {
      gymName: { type: String, required: true, trim: true, maxlength: 150 },
      email: { type: String, lowercase: true, trim: true, maxlength: 254 },
      phone: { type: String, trim: true, maxlength: 20 },
      address: { type: invoiceAddressSchema, required: true },
    },
    membership: {
      planName: { type: String, required: true, trim: true, maxlength: 150 },
      startDate: { type: Date, required: true },
      endDate: { type: Date, required: true },
    },
    taxTreatment: {
      type: String,
      required: true,
      enum: ["not_configured"],
    },
  },
  { _id: false, strict: "throw" }
);

const invoiceLineSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    amount: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    tax: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false, strict: "throw" }
);

const invoiceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      immutable: true,
      index: true,
    },
    membership: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Membership",
      required: [true, "Membership is required"],
      immutable: true,
      index: true,
    },
    gym: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gym",
      required: [true, "Gym is required"],
      immutable: true,
      index: true,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      required: [true, "Payment is required"],
      unique: true,
      immutable: true,
    },
    paymentReference: {
      type: String,
      required: [true, "Payment reference is required"],
      trim: true,
      immutable: true,
      maxlength: 100,
    },
    status: {
      type: String,
      enum: ["paid"],
      required: true,
      default: "paid",
      immutable: true,
    },
    invoiceNumber: {
      type: String,
      required: [true, "Invoice number is required"],
      unique: true,
      immutable: true,
      trim: true,
      maxlength: 32,
      match: [/^[A-Z0-9][A-Z0-9-]{0,31}$/i, "Invoice number is invalid"],
    },
    currency: {
      type: String,
      required: [true, "Currency is required"],
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
      immutable: true,
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0, "Amount cannot be negative"],
      immutable: true,
    },
    discount: {
      type: Number,
      required: true,
      min: [0, "Discount cannot be negative"],
      default: 0,
      immutable: true,
    },
    tax: {
      type: Number,
      required: [true, "Tax is required"],
      min: [0, "Tax cannot be negative"],
      default: 0,
      immutable: true,
    },
    total: {
      type: Number,
      required: [true, "Total is required"],
      min: [0, "Total cannot be negative"],
      immutable: true,
    },
    lines: {
      type: [invoiceLineSchema],
      required: true,
      immutable: true,
      validate: {
        validator: (lines) => lines.length > 0,
        message: "At least one invoice line is required",
      },
    },
    billingSnapshot: {
      type: billingSnapshotSchema,
      required: true,
      immutable: true,
    },
    issuedAt: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
  },
  { timestamps: true }
);

invoiceSchema.index({ user: 1, issuedAt: -1 });
invoiceSchema.index({ gym: 1, issuedAt: -1 });

const Invoice = mongoose.model("Invoice", invoiceSchema);

export default Invoice;
