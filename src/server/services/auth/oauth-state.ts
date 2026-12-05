import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Sealed OAuth round-trip state (contracts/http-api.md): `{state, nonce, codeVerifier?, next,
 * intent?}` as base64url JSON plus an HMAC with AUTH_SECRET, in a 10-minute HttpOnly cookie.
 */
export interface OAuthRoundTrip {
  state: string;
  nonce: string;
  codeVerifier?: string;
  next: string;
  intent?: string;
  issuedAt: number;
}

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

const mac = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(`oauth:${payload}`).digest("base64url");

export function sealRoundTrip(value: OAuthRoundTrip, secret: string): string {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${payload}.${mac(payload, secret)}`;
}

export function openRoundTrip(
  sealed: string | undefined,
  secret: string,
  now = Date.now(),
): OAuthRoundTrip | null {
  if (!sealed || sealed.length > 4000) return null;
  const [payload = "", given = ""] = sealed.split(".");
  const expected = mac(payload, secret);
  if (given.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString()) as OAuthRoundTrip;
    if (typeof value.state !== "string" || typeof value.nonce !== "string") return null;
    if (now - value.issuedAt > OAUTH_STATE_TTL_MS || value.issuedAt > now) return null;
    return value;
  } catch {
    return null;
  }
}

export const sameValue = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
