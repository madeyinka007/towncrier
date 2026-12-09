"use server";

import "server-only";
import { ValidationError } from "@/server/services/errors";
import { deleteOrphan, uploadForBody } from "@/server/services/images";
import type { ActionState } from "./guard";
import { fileBytes, hasFile, resolveImage, runManageAction, text } from "./run";

/** Body-image upload and orphan clean-up on /manage/images (feature 003 US4). */
export async function uploadBodyImageAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction(
    "upload_body_image",
    form,
    async (ctx) => {
      if (!(await fileBytes(form, "image"))) {
        return { ok: false, errors: { image: "Choose an image file." } };
      }
      const alt = text(form, "alt");
      if (!alt) return { ok: false, errors: { alt: "Describe the image (1–200 characters)." } };
      let markdown = "";
      const result = await resolveImage(form, "image", async (bytes) => {
        const uploaded = await uploadForBody(bytes, alt, ctx);
        markdown = uploaded.markdown;
        return uploaded.publicId;
      });
      if ("error" in result) return result.error;
      return { ok: true, markdown };
    },
    { upload: hasFile(form, "image") },
  );
}

export async function deleteOrphanImageAction(
  _prev: unknown,
  form: FormData,
): Promise<ActionState> {
  return runManageAction("delete_image", form, async (ctx) => {
    if (text(form, "confirm") !== "delete") {
      return { ok: false, errors: { confirm: 'Type "delete" to confirm.' } };
    }
    const publicId = text(form, "publicId");
    if (!publicId) throw new ValidationError("No image chosen.");
    await deleteOrphan(publicId, ctx);
    return { tags: [], redirectTo: "/manage/images", entity: "image", id: publicId };
  });
}
