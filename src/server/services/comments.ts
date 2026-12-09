import "server-only";
import { recordChange, SCRIPT_CONTEXT, type ChangeContext } from "./changes";
import { z } from "zod";
import {
  findDuplicate,
  insertComment,
  isPublicPost,
  setCommentStatus,
} from "@/server/queries/comments";
import type { Comment } from "@/server/db/schema";
import { NotFoundError } from "./errors";
import {
  assertFormTimestamp,
  countLinks,
  duplicateWindowStart,
  looksLikeSpam,
  MAX_LINKS,
  messageHash,
} from "./spam";

/** Re-exported for existing callers; the rules live in ./spam.ts. */
export { countLinks, MAX_LINKS };
export const bodyHash = messageHash;

/** data-model.md § Validation schemas › commentInput (comments.author_name 1–80, body 2–2000, email ≤254). */
export const commentInput = z.object({
  postId: z.uuid(),
  authorName: z.string().trim().min(1, "Enter your name.").max(80, "Use 80 characters or fewer."),
  authorEmail: z
    .string()
    .trim()
    .max(254)
    .transform((v) => (v === "" ? undefined : v))
    .pipe(z.email("Enter a valid email address.").optional())
    .optional(),
  body: z
    .string()
    .transform((v) => v.replace(/\r\n?/g, "\n").trim())
    .pipe(
      z
        .string()
        .min(2, "Your comment is too short.")
        .max(2000, "Keep your comment under 2,000 characters."),
    ),
  website: z.string().max(500).optional().default(""),
  ts: z.string().max(200).optional().default(""),
});

export type CommentInput = z.infer<typeof commentInput>;

export type SubmitOutcome = { status: "pending" };

/**
 * The single comment-submission rule set (contracts/server-actions.md, research.md R-07):
 *  - bad/too-fast/expired signature → ValidationError, nothing stored
 *  - honeypot filled or > 2 links → stored as `spam`, normal success
 *  - duplicate body on the same post within 24 h → not stored, normal success
 *  - otherwise → stored as `pending` (pre-moderated, §8.5)
 */
export async function submit(
  input: CommentInput,
  ctx: { ipHash: string; signingSecret: string; now?: Date },
): Promise<SubmitOutcome> {
  const now = ctx.now ?? new Date();
  assertFormTimestamp(input.ts, ctx.signingSecret, now);
  if (!(await isPublicPost(input.postId))) throw new NotFoundError("Post is not public.");

  const hash = messageHash(input.body);
  const isSpam = looksLikeSpam({ honeypot: input.website, text: input.body });
  if (!isSpam && (await findDuplicate(input.postId, hash, duplicateWindowStart(now)))) {
    return { status: "pending" };
  }
  await insertComment({
    postId: input.postId,
    authorName: input.authorName,
    authorEmail: input.authorEmail ?? null,
    body: input.body,
    bodyHash: hash,
    status: isSpam ? "spam" : "pending",
    ipHash: ctx.ipHash,
    createdAt: now,
  });
  return { status: "pending" };
}

/** Moderates comments; returns the affected post ids so callers can revalidate `post:<id>`. */
export async function moderate(
  ids: string[],
  status: Exclude<Comment["status"], "pending">,
  ctx: ChangeContext = SCRIPT_CONTEXT,
): Promise<string[]> {
  const changed = await setCommentStatus(ids, status, async (tx, rows) => {
    // Feature 003: one change-log row per comment whose status changed (no comment text logged).
    for (const row of rows) {
      await recordChange(ctx, "comment", row.id, "moderate", `${row.from} → ${status}`, tx);
    }
  });
  return [...new Set(changed.map((c) => c.postId))];
}
