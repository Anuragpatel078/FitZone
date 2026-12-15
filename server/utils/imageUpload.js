import multer from "multer";
import sharp from "sharp";
import ApiError from "./ApiError.js";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const supportedFormats = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

export const processImageFile = async (file) => {
  if (
    !file
    || !Buffer.isBuffer(file.buffer)
  ) {
    throw new ApiError(400, "Invalid image upload.");
  }

  if (file.buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(413, "Images must be 5 MB or smaller.");
  }

  const expectedFormat = supportedFormats.get(file.mimetype);

  if (!expectedFormat) {
    throw new ApiError(400, "Use a JPEG, PNG, or WebP image.");
  }

  try {
    const source = sharp(file.buffer, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
      sequentialRead: true,
    });
    const metadata = await source.metadata();

    if (
      metadata.format !== expectedFormat
      || !metadata.width
      || !metadata.height
      || metadata.width * metadata.height > MAX_IMAGE_PIXELS
    ) {
      throw new Error("Unsupported image data.");
    }

    const processedBuffer = await source
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();

    return {
      buffer: processedBuffer,
      format: "webp",
      bytes: processedBuffer.length,
    };
  } catch {
    throw new ApiError(400, "The uploaded file is not a valid supported image.");
  }
};

const multipartUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
    fields: 2,
    parts: 3,
  },
}).single("image");

export const parseImageUpload = (req, res, next) => {
  multipartUpload(req, res, async (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(new ApiError(413, "Images must be 5 MB or smaller."));
        return;
      }

      next(new ApiError(400, "Invalid image upload."));
      return;
    }

    if (!req.file || !Buffer.isBuffer(req.file.buffer)) {
      next(new ApiError(400, "Choose an image to upload."));
      return;
    }

    try {
      req.validatedImage = await processImageFile(req.file);
      next();
    } catch (validationError) {
      next(validationError);
    }
  });
};
