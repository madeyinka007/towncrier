import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Save/Follow intents carried through sign-in (research.md R-25): `save:<postId>`,
 * `follow:topic:<id>` or `follow:author:<id>`, signed with AUTH_SECRET and valid for one hour, so a
 * crafted link can't make a reader save or follow something they didn't choose.
 */
export type Intent =
  { kind: "save"; postId: string } | { kind: "follow"; target: "topic" | "author"; id: string };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const BODY = new RegExp(`^(save:${UUID}|follow:(?:topic|author):${UUID})$`);
export const INTENT_TTL_MS = 60 * 60 * 1000;

const mac = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(`intent:${payload}`).digest("base64url");

export function encodeIntent(intent: Intent): string {
  return intent.kind === "save" ? `save:${intent.postId}` : `follow:${intent.target}:${intent.id}`;
}

export function signIntent(intent: Intent, secret: string, now: Date = new Date()): string {
  const payload = `${encodeIntent(intent)}.${now.getTime()}`;
  return `${payload}.${mac(payload, secret)}`;
}

export function verifyIntent(
  token: string | null | undefined,
  secret: string,
  now: Date = new Date(),
): Intent | null {
  if (!token || token.length > 200) return null;
  const lastDot = token.lastIndexOf(".");
  if (lastDot < 0) return null;
  const payload = token.slice(0, lastDot);
  const given = Buffer.from(token.slice(lastDot + 1));
  const expected = Buffer.from(mac(payload, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const tsDot = payload.lastIndexOf(".");
  const body = payload.slice(0, tsDot);
  const issued = Number(payload.slice(tsDot + 1));
  if (!BODY.test(body) || !Number.isFinite(issued)) return null;
  const age = now.getTime() - issued;
  if (age < 0 || age > INTENT_TTL_MS) return null;
  const parts = body.split(":");
  if (parts[0] === "save") return { kind: "save", postId: parts[1]! };
  return { kind: "follow", target: parts[1] as "topic" | "author", id: parts[2]! };
}
