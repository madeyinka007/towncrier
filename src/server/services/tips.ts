import "server-only";
import { z } from "zod";
import { authorIdExists, findRecentDuplicateTip, insertTip } from "@/server/queries/tips";
import { ValidationError } from "./errors";
import { assertFormTimestamp, duplicateWindowStart, looksLikeSpam, messageHash } from "./spam";

/**
 * Tip submission rules (FR-022, constitution §8.9, research.md R-28). Field limits follow
 * data-model.md § tips: message 10–5000, name ≤ 80, contact email ≤ 254. `source` is narrowed to
 * the same-origin pages that carry a tip form.
 */
export const TIP_SOURCE = /^\/(?:category|topic|author)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((v) => (v === "" ? undefined : v))
    .optional();

export const tipInput = z.object({
  message: z
    .string()
    .transform((v) => v.replace(/\r\n?/g, "\n").trim())
    .pipe(
      z
        .string()
        .min(10, "Tell us a little more (at least 10 characters).")
        .max(5000, "Keep your message under 5,000 characters."),
    ),
  name: optionalText(80),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .transform((v) => (v === "" ? undefined : v))
    .pipe(z.email("Enter a valid email address.").optional())
    .optional(),
  authorId: z
    .string()
    .transform((v) => (v === "" ? undefined : v))
    .pipe(z.uuid().optional())
    .optional(),
  source: z.string().regex(TIP_SOURCE),
  website: z.string().max(500).optional().default(""),
  ts: z.string().max(200).optional().default(""),
});

export type TipInput = z.infer<typeof tipInput>;

/**
 * Stores a tip for the newsroom:
 *  - bad/too-fast/expired form signature → ValidationError, nothing stored
 *  - honeypot filled or > 2 links → stored as `spam`, normal success (bots get no signal)
 *  - same message from the same IP within 24 h → not stored, normal success
 */
export async function submitTip(
  input: TipInput,
  ctx: { ipHash: string; signingSecret: string; now?: Date },
): Promise<{ received: true }> {
  const now = ctx.now ?? new Date();
  assertFormTimestamp(input.ts, ctx.signingSecret, now);
  if (input.authorId && !(await authorIdExists(input.authorId))) {
    throw new ValidationError("Unknown author.");
  }
  const hash = messageHash(input.message);
  const isSpam = looksLikeSpam({ honeypot: input.website, text: input.message });
  if (!isSpam && (await findRecentDuplicateTip(ctx.ipHash, hash, duplicateWindowStart(now)))) {
    return { received: true };
  }
  await insertTip({
    message: input.message,
    name: input.name ?? null,
    contactEmail: input.contactEmail ?? null,
    authorId: input.authorId ?? null,
    source: input.source,
    ipHash: ctx.ipHash,
    messageHash: hash,
    status: isSpam ? "spam" : "new",
    createdAt: now,
  });
  return { received: true };
}
