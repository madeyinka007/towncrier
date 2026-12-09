import "server-only";
import { db } from "@/server/db/client";
import { destroyImage, uploadImageBuffer } from "@/server/integrations/cloudinary";
import { findOrphanImages, isImageReferenced } from "@/server/queries/images";
import { recordChange, type ChangeContext } from "./changes";
import { ConflictError, ValidationError } from "./errors";

/**
 * Image uploads from /manage (feature 003 US4, research.md R-08). The file is checked and
 * uploaded first; the upload is recorded on its own, so an upload whose save later fails is
 * listed as an orphan rather than forgotten (spec edge case).
 */
export async function uploadAndRecord(bytes: Uint8Array, ctx: ChangeContext): Promise<string> {
  const publicId = await uploadImageBuffer(bytes);
  await db.transaction((tx) =>
    recordChange(ctx, "image", publicId, "upload", `uploaded ${publicId}`, tx),
  );
  return publicId;
}

/** Body image: returns the Markdown the editor pastes into a post (constitution §7.3). */
export async function uploadForBody(
  bytes: Uint8Array,
  alt: string,
  ctx: ChangeContext,
): Promise<{ publicId: string; markdown: string }> {
  const text = alt.trim();
  if (!text || text.length > 200) {
    throw new ValidationError("Alt text is required.", {
      alt: "Describe the image (1–200 characters).",
    });
  }
  const publicId = await uploadAndRecord(bytes, ctx);
  const safeAlt = text.replace(/[[\]\\]/g, "");
  return { publicId, markdown: `![${safeAlt}](cloudinary:${publicId})` };
}

export const listOrphanImages = () => findOrphanImages();

export async function deleteOrphan(publicId: string, ctx: ChangeContext): Promise<void> {
  if (await isImageReferenced(publicId)) {
    throw new ConflictError("This image is in use now, so it was not deleted.");
  }
  await destroyImage(publicId);
  await db.transaction((tx) =>
    recordChange(ctx, "image", publicId, "delete", `deleted ${publicId}`, tx),
  );
}
