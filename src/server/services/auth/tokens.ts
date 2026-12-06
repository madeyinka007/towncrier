import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** 32 random bytes, base64url (43 chars): session cookies and emailed links (research.md R-21/22). */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only this SHA-256 hex digest is stored; a leaked table can't be replayed (Principle VI). */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
