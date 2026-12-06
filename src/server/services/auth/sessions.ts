import "server-only";
import { SITE } from "@/config/site";
import { deleteSession, extendSession, findSession, insertSession } from "@/server/queries/readers";
import type { ReaderAccount } from "@/server/db/schema";
import { generateToken, hashToken, TOKEN_PATTERN } from "./tokens";

/**
 * Reader sessions (constitution Principle VI, research.md R-21): a random token in an HttpOnly
 * cookie, stored only as a hash. Sliding 30-day expiry, renewed when under 15 days remain, with an
 * absolute cap of 180 days from creation. Sign-out and account deletion delete the row.
 */
export const SESSION_TTL_MS = 30 * 86_400_000;
export const SESSION_RENEW_BELOW_MS = 15 * 86_400_000;
export const SESSION_MAX_AGE_MS = 180 * 86_400_000;

export const secureCookies = () => SITE.url.startsWith("https://");
/** `__Host-` pins the cookie to this exact host over HTTPS; plain `tc_session` on http localhost. */
export const sessionCookieName = () => (secureCookies() ? "__Host-tc_session" : "tc_session");

export function sessionCookie(token: string) {
  return {
    name: sessionCookieName(),
    value: token,
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "lax" as const,
    path: "/",
    // The browser keeps it up to the absolute cap; the database enforces the sliding expiry.
    maxAge: Math.floor(SESSION_MAX_AGE_MS / 1000),
  };
}

/** Pure renewal rule: the new expiry, `null` when no renewal is due, or "expired". */
export function sessionRenewal(
  createdAt: Date,
  expiresAt: Date,
  now: Date,
): Date | null | "expired" {
  const cap = createdAt.getTime() + SESSION_MAX_AGE_MS;
  if (expiresAt.getTime() <= now.getTime() || cap <= now.getTime()) return "expired";
  if (expiresAt.getTime() - now.getTime() >= SESSION_RENEW_BELOW_MS) return null;
  return new Date(Math.min(now.getTime() + SESSION_TTL_MS, cap));
}

export async function createSession(accountId: string, now = new Date()): Promise<string> {
  const token = generateToken();
  await insertSession({
    tokenHash: hashToken(token),
    accountId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  });
  return token;
}

export async function validateSession(
  token: string | undefined,
  now = new Date(),
): Promise<ReaderAccount | null> {
  if (!token || !TOKEN_PATTERN.test(token)) return null;
  const tokenHash = hashToken(token);
  const row = await findSession(tokenHash);
  if (!row) return null;
  const renewal = sessionRenewal(row.createdAt, row.expiresAt, now);
  if (renewal === "expired") {
    await deleteSession(tokenHash);
    return null;
  }
  if (renewal) await extendSession(tokenHash, renewal);
  return row.account;
}

export async function endSession(token: string | undefined): Promise<void> {
  if (token && TOKEN_PATTERN.test(token)) await deleteSession(hashToken(token));
}
