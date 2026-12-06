import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/config/env";
import { SITE } from "@/config/site";
import { logger } from "@/lib/logger";
import { encodeIntent, signIntent, verifyIntent, type Intent } from "@/lib/signed-intent";
import { sendSignInEmail } from "@/server/integrations/email";
import {
  consumeSignInToken,
  findOrCreateAccount,
  insertSignInToken,
  peekSignInToken,
} from "@/server/queries/readers";
import type { ReaderAccount } from "@/server/db/schema";
import { isWithinLimit } from "@/server/services/rate-limit";
import { displayNameFor, maskEmail } from "./names";
import { generateToken, hashToken, TOKEN_PATTERN } from "./tokens";

/**
 * Emailed sign-in links (research.md R-22). Requesting a link always gives the same answer, so the
 * form never reveals who has an account; the email is sent after the response (`after()` in the
 * caller). The GET link only shows a confirm button; the POST consumes the token atomically.
 */
export const LINK_TTL_MS = 15 * 60 * 1000;

const emailKey = (email: string) =>
  createHmac("sha256", env.IP_HASH_SECRET).update(`email:${email}`).digest("hex");

export interface LinkRequest {
  email: string;
  nextPath: string;
  intent: Intent | null;
}

/**
 * Returns a function that creates and sends the link, or null when the per-email limit is reached.
 * Both outcomes look the same to the reader (contracts/server-actions.md).
 */
export async function prepareSignInLink(
  request: LinkRequest,
  now = new Date(),
): Promise<(() => Promise<void>) | null> {
  if (!(await isWithinLimit("sign_in_email", emailKey(request.email)))) return null;
  return async () => {
    const token = generateToken();
    await insertSignInToken({
      tokenHash: hashToken(token),
      email: request.email,
      intent: request.intent ? signIntent(request.intent, env.AUTH_SECRET ?? "", now) : null,
      nextPath: request.nextPath,
      createdAt: now,
      expiresAt: new Date(now.getTime() + LINK_TTL_MS),
    });
    try {
      await sendSignInEmail(request.email, `${SITE.url}/sign-in?token=${token}`);
      logger.info("reader.sign_in_requested", { method: "email" });
    } catch (error) {
      logger.error("reader.sign_in_failed", { reason: "email-send", error });
    }
  };
}

/** Confirm page data: the masked email of a live link, without consuming it. */
export async function peekLink(token: string, now = new Date()): Promise<string | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const row = await peekSignInToken(hashToken(token), now);
  return row ? maskEmail(row.email) : null;
}

export interface ConfirmedSignIn {
  account: ReaderAccount;
  created: boolean;
  nextPath: string;
  intent: Intent | null;
}

/** Consumes the link (single use) and finds or creates the account for its verified email. */
export async function confirmLink(
  token: string,
  now = new Date(),
): Promise<ConfirmedSignIn | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const row = await consumeSignInToken(hashToken(token), now);
  if (!row) return null;
  const { account, created } = await findOrCreateAccount(
    row.email,
    displayNameFor(null, row.email),
  );
  return {
    account,
    created,
    nextPath: row.nextPath,
    intent: verifyIntent(row.intent, env.AUTH_SECRET ?? "", now),
  };
}

export { encodeIntent };
