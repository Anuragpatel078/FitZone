import ApiError from "../utils/ApiError.js";
import { requireBody } from "../utils/authValidation.js";

const orderIdPattern = /^order_[A-Za-z0-9]{1,64}$/;
const paymentIdPattern = /^pay_[A-Za-z0-9]{1,64}$/;
const signaturePattern = /^[a-f\d]{64}$/i;
const allowedBodyFields = new Set([
  "razorpay_order_id",
  "razorpay_payment_id",
  "razorpay_signature",
]);

export const parsePaymentVerificationRequest = (body) => {
  const requestBody = requireBody({ body });
  const errors = [];
  const unsupportedFields = Object.keys(requestBody).filter(
    (field) => !allowedBodyFields.has(field)
  );

  for (const field of unsupportedFields) {
    errors.push({
      field,
      message: "This payment verification field is not supported.",
    });
  }

  if (
    typeof requestBody.razorpay_order_id !== "string"
    || !orderIdPattern.test(requestBody.razorpay_order_id)
  ) {
    errors.push({
      field: "razorpay_order_id",
      message: "Must be a valid Razorpay order ID.",
    });
  }

  if (
    typeof requestBody.razorpay_payment_id !== "string"
    || !paymentIdPattern.test(requestBody.razorpay_payment_id)
  ) {
    errors.push({
      field: "razorpay_payment_id",
      message: "Must be a valid Razorpay payment ID.",
    });
  }

  if (
    typeof requestBody.razorpay_signature !== "string"
    || !signaturePattern.test(requestBody.razorpay_signature)
  ) {
    errors.push({
      field: "razorpay_signature",
      message: "Must be a valid payment signature.",
    });
  }

  if (errors.length > 0) {
    throw new ApiError(
      400,
      "Invalid payment verification request.",
      errors
    );
  }

  return {
    orderId: requestBody.razorpay_order_id,
    paymentId: requestBody.razorpay_payment_id,
    signature: requestBody.razorpay_signature,
  };
};

export const validatePaymentVerificationRequest = (req, res, next) => {
  try {
    req.paymentVerificationRequest = parsePaymentVerificationRequest(
      req.body
    );
    next();
  } catch (error) {
    next(error);
  }
};
