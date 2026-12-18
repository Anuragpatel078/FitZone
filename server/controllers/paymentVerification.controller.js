import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import paymentVerificationService from "../services/paymentVerification.service.js";

export const verifyCheckoutPayment = asyncHandler(async (req, res) => {
  const result = await paymentVerificationService.verifyPayment({
    userId: req.user.id,
    ...req.paymentVerificationRequest,
  });

  res.status(200).json(
    new ApiResponse(
      200,
      {
        membership: {
          id: result.membershipId,
          status: "active",
        },
        payment: {
          status: "completed",
        },
        invoice: {
          invoiceNumber: result.invoiceNumber,
        },
        replayed: result.replayed,
      },
      result.replayed
        ? "Payment was already verified."
        : "Payment verified and membership activated."
    )
  );
});
