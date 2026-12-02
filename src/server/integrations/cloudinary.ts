import "server-only";
import { stat } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "@/config/env";

/**
 * The only module that imports the Cloudinary SDK (constitution §4.6, §11.6). Uploads are
 * signed with the API secret and run only from operator scripts; the browser never uploads.
 */
export const ALLOWED_IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp", "avif"] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

let configured = false;
function client() {
  if (!configured) {
    cloudinary.config({
      cloud_name: env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

export class ImageRejectedError extends Error {
  override name = "ImageRejectedError";
}

/** Validates format and size before any network call. */
export async function assertUploadableImage(filePath: string): Promise<void> {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  if (!(ALLOWED_IMAGE_FORMATS as readonly string[]).includes(ext)) {
    throw new ImageRejectedError(
      `${path.basename(filePath)}: format "${ext}" not allowed (${ALLOWED_IMAGE_FORMATS.join(", ")}).`,
    );
  }
  const { size } = await stat(filePath);
  if (size > MAX_IMAGE_BYTES) {
    throw new ImageRejectedError(
      `${path.basename(filePath)}: ${size} bytes exceeds the 10 MB limit.`,
    );
  }
}

/** Signed upload into `towncrier/{SITE_ENV}/`; returns the public_id the database stores. */
export async function uploadImage(filePath: string, publicIdHint?: string): Promise<string> {
  await assertUploadableImage(filePath);
  const result = await client().uploader.upload(filePath, {
    folder: `towncrier/${env.SITE_ENV}`,
    public_id: publicIdHint,
    resource_type: "image",
    allowed_formats: [...ALLOWED_IMAGE_FORMATS],
    overwrite: false,
    unique_filename: !publicIdHint,
    timeout: TIMEOUT_MS,
  });
  return result.public_id;
}
