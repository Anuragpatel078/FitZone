import ApiError from "../utils/ApiError.js";

const INVOICE_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{0,31}$/i;

export const parseInvoiceNumber = (value) => {
  if (
    typeof value !== "string"
    || !INVOICE_NUMBER_PATTERN.test(value)
  ) {
    throw new ApiError(400, "Invalid invoice number.");
  }

  return value;
};

export const validateInvoiceNumber = (req, res, next) => {
  try {
    req.invoiceNumber = parseInvoiceNumber(req.params.invoiceNumber);
    next();
  } catch (error) {
    next(error);
  }
};
