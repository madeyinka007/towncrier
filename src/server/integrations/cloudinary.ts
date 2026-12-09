import "server-only";
import { createHash } from "node:crypto";
import { stat } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "@/config/env";
import { detectImageFormat } from "@/lib/image-format";

/**
 * The only module that imports the Cloudinary SDK (constitution §4.6, §11.6). Uploads are
 * signed with the API secret and run server-side only: from operator scripts and, since
 * constitution v4, from /manage Server Actions. The browser never contacts Cloudinary.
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

/** Checks size and real format (first bytes) before any network call (data-model.md Upload.file). */
export function assertUploadableBytes(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) throw new ImageRejectedError("The file is empty.");
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ImageRejectedError(
      `The file is ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB; the limit is 10 MB.`,
    );
  }
  if (!detectImageFormat(bytes)) {
    throw new ImageRejectedError("This is not a JPG, PNG, WebP or AVIF image.");
  }
}

/**
 * Feature 003 (research.md R-08): signed upload of an in-memory file into `towncrier/{SITE_ENV}/`.
 * With IMAGE_UPLOAD_TRANSPORT=fake (CI and E2E only; refused in production) nothing is sent and a
 * deterministic public_id is returned.
 */
export async function uploadImageBuffer(bytes: Uint8Array): Promise<string> {
  assertUploadableBytes(bytes);
  if (env.IMAGE_UPLOAD_TRANSPORT === "fake") {
    const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    return `towncrier/${env.SITE_ENV}/fake-${digest}`;
  }
  const result = await new Promise<{ public_id: string }>((resolve, reject) => {
    const stream = client().uploader.upload_stream(
      {
        folder: `towncrier/${env.SITE_ENV}`,
        resource_type: "image",
        allowed_formats: [...ALLOWED_IMAGE_FORMATS],
        overwrite: false,
        unique_filename: true,
        timeout: TIMEOUT_MS,
      },
      (error, uploaded) => {
        if (error || !uploaded) reject(error ?? new Error("Upload returned no result."));
        else resolve(uploaded);
      },
    );
    stream.end(Buffer.from(bytes));
  });
  return result.public_id;
}

/** Deletes an uploaded image (orphan clean-up, feature 003). Only this site's folder. */
export async function destroyImage(publicId: string): Promise<void> {
  if (!publicId.startsWith(`towncrier/${env.SITE_ENV}/`)) {
    throw new ImageRejectedError("Only this site's uploads can be deleted here.");
  }
  if (env.IMAGE_UPLOAD_TRANSPORT === "fake") return;
  await client().uploader.destroy(publicId, { resource_type: "image", invalidate: true });
}
