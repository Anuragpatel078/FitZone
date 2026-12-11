import mongoose from "mongoose";

const razorpayWebhookEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
      unique: true,
    },
    event: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    orderId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    paymentId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    outcome: {
      type: String,
      required: true,
      enum: [
        "payment_completed",
        "payment_already_completed",
        "payment_failed",
        "unknown_order",
        "ignored",
      ],
    },
  },
  { timestamps: true }
);

const RazorpayWebhookEvent = mongoose.model(
  "RazorpayWebhookEvent",
  razorpayWebhookEventSchema
);

export default RazorpayWebhookEvent;
