import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import invoiceService from "../services/invoice.service.js";

export const getInvoice = asyncHandler(async (req, res) => {
  const invoice = req.user.role === "owner"
    ? await invoiceService.getInvoiceForOwner(
      req.user.id,
      req.invoiceNumber
    )
    : await invoiceService.getInvoiceForMember(
      req.user.id,
      req.invoiceNumber
    );

  res.status(200).json(
    new ApiResponse(200, { invoice }, "Invoice retrieved successfully.")
  );
});
