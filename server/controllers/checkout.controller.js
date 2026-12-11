import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import checkoutService from "../services/checkout.service.js";

export const createCheckoutOrder = asyncHandler(async (req, res) => {
  const result = await checkoutService.createOrder({
    userId: req.user.id,
    ...req.checkoutOrderRequest,
  });
  const statusCode = result.replayed ? 200 : 201;

  res.status(statusCode).json(
    new ApiResponse(
      statusCode,
      { order: result.order },
      result.replayed
        ? "Existing checkout order retrieved."
        : "Checkout order created."
    )
  );
});
