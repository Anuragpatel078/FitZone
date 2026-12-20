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
      const claimed = await ContactSubmissionModel.findOneAndUpdate(
        { _id: existing._id, status: "failed" },
        { $set: { status: "pending", recipient: recipientEmail } },
        { returnDocument: "after" }
      ).select("_id").lean();
      if (!claimed) {
        throw new ApiError(409, "This submission is already being processed.");
      }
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

    const markFailed = () => ContactSubmissionModel.updateOne(
      { idempotencyKeyHash: submission.idempotencyKeyHash, status: "pending" },
      { $set: { status: "failed" } }
    );
    let delivery;
    try {
      delivery = await sendMessage({
        name: submission.name,
        email: submission.email,
        phone: submission.phone,
        subject: submission.subject,
        message: submission.message,
      });
    } catch {
      await markFailed();
      throw new ApiError(
        503,
        "Your message could not be delivered. Please try again later."
      );
    }

    if (
      !delivery
      || delivery.delivered !== true
      || delivery.status !== "sent"
    ) {
      await markFailed();
      throw new ApiError(
        503,
        "Your message could not be delivered. Please try again later."
      );
    }

    const sent = await ContactSubmissionModel.updateOne(
      { idempotencyKeyHash: submission.idempotencyKeyHash, status: "pending" },
      { $set: { status: "sent" } }
    );
    if ((sent.modifiedCount ?? sent.nModified) !== 1) {
      throw new ApiError(
        503,
        "Your message delivery could not be confirmed. Please retry the same submission."
      );
    }

    return { duplicate: false };
  };

  return Object.freeze({ submit });
};

const contactService = createContactService();
export default contactService;
