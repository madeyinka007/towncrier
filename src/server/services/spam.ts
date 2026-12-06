import "server-only";
import { createHash } from "node:crypto";
import { verifyTimestamp } from "@/lib/form-signature";
import { ValidationError } from "./errors";

/**
 * Spam signals shared by every open reader form: comments and tips (research.md R-07, R-28;
 * constitution §15 constraint 3: one rule, one place).
 */
export const MAX_LINKS = 2;
export const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function countLinks(text: string): number {
  return (text.match(/https?:\/\/|www\./gi) ?? []).length;
}

/** Hash of the normalised text for the 24 h duplicate check (case and whitespace insensitive). */
export function messageHash(text: string): string {
  return createHash("sha256").update(text.toLowerCase().replace(/\s+/g, " ").trim()).digest("hex");
}

/** A filled honeypot or too many links: stored as `spam` behind the normal success response. */
export function looksLikeSpam(input: { honeypot: string; text: string }): boolean {
  return input.honeypot.trim() !== "" || countLinks(input.text) > MAX_LINKS;
}

/** The signed form timestamp must be 3 s – 24 h old; otherwise nothing is stored. */
export function assertFormTimestamp(token: string, secret: string, now: Date): void {
  if (verifyTimestamp(token, secret, { now }) !== "ok") {
    throw new ValidationError("Please wait a moment and try again.");
  }
}

export function duplicateWindowStart(now: Date): Date {
  return new Date(now.getTime() - DUPLICATE_WINDOW_MS);
}
