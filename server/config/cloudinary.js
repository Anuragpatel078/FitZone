import { v2 as cloudinary } from "cloudinary";
import env from "./env.js";

if (env.MEDIA_STORAGE === "cloudinary") {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
    timeout: 30_000,
  });
}

export const uploadCloudinaryImage = (buffer) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream(
    {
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

  stream.end(buffer);
});

export const deleteCloudinaryImage = (publicId) =>
  cloudinary.uploader.destroy(publicId, {
    invalidate: true,
    resource_type: "image",
  });
