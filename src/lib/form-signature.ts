import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed issue time for the comment form (research.md R-07): the server renders
 * `{issuedAt}.{hmac}` in a hidden field; a submission is accepted only 3 s – 24 h later.
 * Works without JavaScript because the token is rendered on the server.
 */
export type SignatureCheck = "ok" | "invalid" | "too-fast" | "expired";

const sign = (issuedAt: string, secret: string) =>
  createHmac("sha256", secret).update(`comment-form:${issuedAt}`).digest("hex");

export function signTimestamp(secret: string, now: Date = new Date()): string {
  const issuedAt = String(now.getTime());
  return `${issuedAt}.${sign(issuedAt, secret)}`;
}

export function verifyTimestamp(
  token: string | null | undefined,
  secret: string,
  {
    minMs = 3_000,
    maxMs = 86_400_000,
    now = new Date(),
  }: { minMs?: number; maxMs?: number; now?: Date } = {},
): SignatureCheck {
  const match = /^(\d{13})\.([0-9a-f]{64})$/.exec(token ?? "");
  if (!match) return "invalid";
  const [, issuedAt = "", mac = ""] = match;
  const expected = Buffer.from(sign(issuedAt, secret), "hex");
  const given = Buffer.from(mac, "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";
  const age = now.getTime() - Number(issuedAt);
  if (age < minMs) return "too-fast";
  if (age > maxMs) return "expired";
  return "ok";
}
