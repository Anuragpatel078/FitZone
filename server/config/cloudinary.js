import { v2 as cloudinary } from "cloudinary";
import env from "./env.js";

if (env.MEDIA_STORAGE === "cloudinary") {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Provider messages can contain signatures, signed parameters and private URLs.
// Only fixed categories and a validated HTTP status may reach the logger.
const failureCategory = (error, status) => {
  const code = typeof error?.code === "string" ? error.code : "";
  const message = typeof error?.message === "string" ? error.message : "";

  if (
    status === 499 || status === 408 || error?.name === "TimeoutError"
    || code === "ETIMEDOUT" || code === "ESOCKETTIMEDOUT"
  ) return "timeout";
  if (["ENOTFOUND", "EAI_AGAIN"].includes(code)) return "dns";
  if (/^(ERR_TLS_|ERR_SSL_|CERT_|UNABLE_TO_VERIFY_|DEPTH_ZERO_)/.test(code)) return "tls";
  if (["ECONNRESET", "ECONNREFUSED", "EPIPE", "ENETUNREACH", "EHOSTUNREACH"].includes(code)) {
    return "network";
  }
  if (code.startsWith("ERR_STREAM_")) return "stream";
  if (/^Invalid Signature/i.test(message)) return "invalid_signature";
  if (/^(Unknown|Invalid|Disabled) API[ _]key/i.test(message)) return "invalid_api_key";
  if (/^(Unknown|Invalid) cloud[ _](name|identifier)/i.test(message)) return "invalid_cloud_name";
  if (/^Stale request/i.test(message)) return "stale_request";
  if (/^Must supply (api_key|api_secret|cloud_name)/i.test(message)) return "configuration";
  if (/^Server return invalid JSON response/i.test(message)) return "invalid_response";
  if (/^(Invalid|Unsupported) (asset_)?folder/i.test(message)) return "folder";
  if (/^Invalid image/i.test(message)) return "invalid_image";
  if (status === 401) return "authentication";
  if (status === 403) return "permission";
  if (status === 413) return "size_limit";
  if (status === 420 || status === 429) return "rate_limit";
  if (status >= 500) return "provider";
  if (status >= 400) return "invalid_request";
  return "unknown";
};

export const cloudinaryFailureDetails = (error) => {
  const cause = error?.error ?? error;
  const status = cause?.http_code ?? cause?.statusCode
    ?? error?.http_code ?? error?.statusCode;
  const httpStatus = Number.isInteger(status) && status >= 100 && status <= 599
    ? status : null;
  return { category: failureCategory(cause, httpStatus), httpStatus };
};

export const uploadCloudinaryImage = (buffer) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream(
    {
      // The Node SDK reads its socket timeout from the individual upload options.
      timeout: 30_000,
      folder: `fitzone/${env.NODE_ENV}/images`,
      resource_type: "image",
      format: "webp",
      overwrite: false,
      unique_filename: true,
      use_filename: false,
    },
    (error, result) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(result);
    }
  );

  stream.once("error", reject);
  stream.end(buffer);
});

export const deleteCloudinaryImage = (publicId) =>
  cloudinary.uploader.destroy(publicId, {
    invalidate: true,
    resource_type: "image",
  });
