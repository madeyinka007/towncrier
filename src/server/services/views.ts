import "server-only";
import { isbot } from "isbot";
import { utcDay } from "@/lib/dates";
import { insertViewEvent } from "@/server/queries/views";

/**
 * The one "a view counts once per visitor per UTC day" rule (constitution §8.4).
 * Bots and missing visitor ids are ignored. Returns whether a view was counted.
 */
export async function recordView(
  postId: string,
  visitorId: string | null,
  userAgent: string | null,
  now: Date = new Date(),
): Promise<boolean> {
  if (!visitorId) return false;
  if (!userAgent || isbot(userAgent)) return false;
  return insertViewEvent(postId, visitorId, utcDay(now));
}
