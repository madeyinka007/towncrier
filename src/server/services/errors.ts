import "server-only";
import type { ActionError } from "@/lib/result";
import { logger } from "@/lib/logger";

/** Typed domain errors thrown by services (constitution §4.4). */
export class NotFoundError extends Error {
  override name = "NotFoundError";
}

export class ValidationError extends Error {
  override name = "ValidationError";
  constructor(
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

export class RateLimitedError extends Error {
  override name = "RateLimitedError";
  constructor(readonly action: string) {
    super(`Rate limit exceeded for ${action}`);
  }
}

export class ConflictError extends Error {
  override name = "ConflictError";
}

/**
 * Feature 003 (research.md R-07): the record changed since the editor loaded it. A ConflictError,
 * so existing handlers still treat it as a conflict; /manage forms show the "changed since you
 * opened it" banner for this one specifically.
 */
export class StaleError extends ConflictError {
  override name = "StaleError";
  constructor(what = "This item") {
    super(`${what} changed since it was loaded.`);
  }
}

export class NoVisitorError extends Error {
  override name = "NoVisitorError";
}

export const USER_MESSAGES = {
  RATE_LIMITED: "Please try again shortly.",
  NO_VISITOR: "Please enable cookies to like articles.",
  NOT_FOUND: "That article is no longer available.",
  UNEXPECTED: "Something went wrong. Please try again.",
} as const;

/** Maps any thrown value to a user-safe error. Internals never reach the client. */
export function toActionError(error: unknown, context: { route?: string } = {}): ActionError {
  if (error instanceof ValidationError) {
    return { code: "VALIDATION", message: error.message, fieldErrors: error.fieldErrors };
  }
  if (error instanceof RateLimitedError) {
    return { code: "RATE_LIMITED", message: USER_MESSAGES.RATE_LIMITED };
  }
  if (error instanceof NoVisitorError) {
    return { code: "NO_VISITOR", message: USER_MESSAGES.NO_VISITOR };
  }
  if (error instanceof NotFoundError) {
    return { code: "NOT_FOUND", message: USER_MESSAGES.NOT_FOUND };
  }
  logger.error("Unexpected error in action", { ...context, error });
  return { code: "UNEXPECTED", message: USER_MESSAGES.UNEXPECTED };
}
