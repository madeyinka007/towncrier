import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { posts, postViewEvents } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

/**
 * Counted views (constitution §8.4): at most one row per (post, visitor, UTC day); the
 * denormalised `posts.view_count` increments in the same transaction only when a row is new.
 * Returns true when the view was counted.
 */
export async function insertViewEvent(
  postId: string,
  visitorId: string,
  viewDate: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, postId), publishedPostsWhere()));
    if (!target) return false;
    const inserted = await tx
      .insert(postViewEvents)
      .values({ postId, visitorId, viewDate })
      .onConflictDoNothing()
      .returning({ postId: postViewEvents.postId });
    if (inserted.length === 0) return false;
    await tx
      .update(posts)
      .set({ viewCount: sql`${posts.viewCount} + 1` })
      .where(eq(posts.id, postId));
    return true;
  });
}
