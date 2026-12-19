import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import contactService from "../services/contact.service.js";

export const submitContactMessage = asyncHandler(async (req, res) => {
  const result = await contactService.submit(req.contactSubmission);

  res.status(200).json(
    new ApiResponse(
      200,
      { submitted: true, duplicate: result.duplicate },
      result.duplicate
        ? "Your message was already sent."
        : "Your message has been sent."
    )
  );
});
