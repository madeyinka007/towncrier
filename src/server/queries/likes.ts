import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { postLikes, posts } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

/**
 * Likes (constitution §8.3). The unique (post_id, visitor_id) constraint makes liking
 * idempotent; `posts.like_count` changes in the same transaction, only when a row changed (§6.3).
 */
export async function setLikeRow(
  postId: string,
  visitorId: string,
  liked: boolean,
): Promise<number | null> {
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, postId), publishedPostsWhere()))
      .for("update");
    if (!target) return null;
    if (liked) {
      const inserted = await tx
        .insert(postLikes)
        .values({ postId, visitorId })
        .onConflictDoNothing()
        .returning({ postId: postLikes.postId });
      if (inserted.length) {
        await tx
          .update(posts)
          .set({ likeCount: sql`${posts.likeCount} + 1` })
          .where(eq(posts.id, postId));
      }
    } else {
      const deleted = await tx
        .delete(postLikes)
        .where(and(eq(postLikes.postId, postId), eq(postLikes.visitorId, visitorId)))
        .returning({ postId: postLikes.postId });
      if (deleted.length) {
        await tx
          .update(posts)
          .set({ likeCount: sql`greatest(${posts.likeCount} - 1, 0)` })
          .where(eq(posts.id, postId));
      }
    }
    const [row] = await tx
      .select({ likeCount: posts.likeCount })
      .from(posts)
      .where(eq(posts.id, postId));
    return row?.likeCount ?? 0;
  });
}

/** Per-visitor state — never cached (constitution §4.3). */
export async function hasVisitorLiked(postId: string, visitorId: string): Promise<boolean> {
  const [row] = await db
    .select({ postId: postLikes.postId })
    .from(postLikes)
    .where(and(eq(postLikes.postId, postId), eq(postLikes.visitorId, visitorId)))
    .limit(1);
  return Boolean(row);
}
