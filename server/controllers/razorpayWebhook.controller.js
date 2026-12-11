import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import razorpayWebhookService from "../services/razorpayWebhook.service.js";

export const receiveRazorpayWebhook = asyncHandler(async (req, res) => {
  const result = await razorpayWebhookService.processWebhook({
    rawBody: req.rawBody,
    signature: req.get("x-razorpay-signature"),
    eventId: req.get("x-razorpay-event-id"),
  });

  res.status(200).json(
    new ApiResponse(
      200,
      { received: true, replayed: result.replayed },
      "Webhook processed."
    )
  );
});
