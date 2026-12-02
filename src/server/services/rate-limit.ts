import "server-only";
import { RATE_LIMITS, type RateLimitAction } from "@/config/rate-limits";
import { incrementRateLimit } from "@/server/queries/rate-limits";
import { RateLimitedError } from "./errors";

/** Start of the fixed window containing `now`, aligned to the window size. */
export function windowStartFor(now: Date, windowSeconds: number): Date {
  const ms = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

/**
 * The single rate-limit implementation (constitution §11.4). `subject` is an ip hash or
 * visitor id; the key never contains a raw IP. Throws RateLimitedError when over the limit.
 */
export async function assertWithinLimit(
  action: RateLimitAction,
  subject: string,
  now: Date = new Date(),
): Promise<void> {
  const { limit, windowSeconds } = RATE_LIMITS[action];
  const count = await incrementRateLimit(
    `${action}:${subject}`,
    windowStartFor(now, windowSeconds),
  );
  if (count > limit) throw new RateLimitedError(action);
}

/** Like assertWithinLimit but returns a boolean, for read paths that degrade instead of failing. */
export async function isWithinLimit(
  action: RateLimitAction,
  subject: string,
  now: Date = new Date(),
): Promise<boolean> {
  try {
    await assertWithinLimit(action, subject, now);
    return true;
  } catch (error) {
    if (error instanceof RateLimitedError) return false;
    throw error;
  }
}
