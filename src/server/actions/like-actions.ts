"use server";
import "server-only";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { readVisitorId } from "@/lib/visitor";
import { fail, ok, type ActionResult } from "@/lib/result";
import { NoVisitorError, toActionError } from "@/server/services/errors";
import { setLike } from "@/server/services/likes";
import { assertWithinLimit } from "@/server/services/rate-limit";

/** data-model.md § Validation schemas › likeInput. `liked` is the desired end state. */
const likeInput = z.object({ postId: z.uuid(), liked: z.boolean() }).strict();

/** contracts/server-actions.md `toggleLikeAction`: validate → rate-limit → one service call. */
export async function toggleLikeAction(
  input: unknown,
): Promise<ActionResult<{ liked: boolean; likeCount: number }>> {
  const parsed = likeInput.safeParse(input);
  if (!parsed.success) return fail({ code: "VALIDATION", message: "Invalid request." });
  try {
    const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
    const visitorId = readVisitorId(cookieStore, requestHeaders);
    if (!visitorId) throw new NoVisitorError();
    await assertWithinLimit("like", visitorId);
    return ok(await setLike(parsed.data.postId, visitorId, parsed.data.liked));
  } catch (error) {
    return fail(toActionError(error, { route: "toggleLikeAction" }));
  }
}
