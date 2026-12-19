import ContactSubmission from "../models/ContactSubmission.js";
import ApiError from "../utils/ApiError.js";
import env from "../config/env.js";
import { sendContactMessage } from "./email.service.js";

export const createContactService = ({
  ContactSubmissionModel = ContactSubmission,
  recipientEmail = env.CONTACT_RECIPIENT_EMAIL,
  sendMessage = sendContactMessage,
  now = () => new Date(),
} = {}) => {
  const submit = async (submission) => {
    if (
      typeof recipientEmail !== "string"
      || !recipientEmail
    ) {
      throw new ApiError(503, "Contact delivery is temporarily unavailable.");
    }

    let existing = await ContactSubmissionModel.findOne({
      idempotencyKeyHash: submission.idempotencyKeyHash,
    }).select("_id status").lean();

    if (existing?.status === "sent") {
      return { duplicate: true };
    }
    if (existing?.status === "pending") {
      throw new ApiError(409, "This submission is already being processed.");
    }

    if (existing?.status === "failed") {
      await ContactSubmissionModel.findOneAndUpdate(
        { _id: existing._id, status: "failed" },
        { $set: { status: "pending", recipient: recipientEmail } }
      );
    } else {
      try {
        await ContactSubmissionModel.create({
          ...submission,
          recipient: recipientEmail,
          status: "pending",
          createdAt: now(),
        });
      } catch (error) {
        if (error?.code === 11000) {
          existing = await ContactSubmissionModel.findOne({
            idempotencyKeyHash: submission.idempotencyKeyHash,
          }).select("_id status").lean();
          if (existing?.status === "sent") {
            return { duplicate: true };
          }
          throw new ApiError(
            409,
            "This submission is already being processed."
          );
        }
        throw error;
      }
    }

    const delivery = await sendMessage({
      name: submission.name,
      email: submission.email,
      phone: submission.phone,
      subject: submission.subject,
      message: submission.message,
    });

    if (
      !delivery
      || delivery.delivered !== true
      || delivery.status !== "sent"
    ) {
      await ContactSubmissionModel.updateOne(
        { idempotencyKeyHash: submission.idempotencyKeyHash },
        { $set: { status: "failed" } }
      );
      throw new ApiError(
        503,
        "Your message could not be delivered. Please try again later."
      );
    }

    await ContactSubmissionModel.updateOne(
      { idempotencyKeyHash: submission.idempotencyKeyHash },
      { $set: { status: "sent" } }
    );

    return { duplicate: false };
  };

  return Object.freeze({ submit });
};

const contactService = createContactService();
export default contactService;
