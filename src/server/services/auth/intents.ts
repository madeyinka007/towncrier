import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { posts } from "@/server/db/schema";
import { publishedPostsWhere } from "@/server/queries/published";
import { byAuthor, countPublicPostsWhere, inTopic } from "@/server/queries/posts";
import { setFollow, type FollowTarget } from "@/server/queries/follows";
import { setSaved } from "@/server/queries/saved";
import type { Intent } from "@/lib/signed-intent";

/** True when a Save target is a public post. */
export async function isPublicPostId(postId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.id, postId), publishedPostsWhere()))
    .limit(1);
  return Boolean(row);
}

/** A Follow target must be a topic or author with public posts (contracts/server-actions.md). */
export async function isFollowableTarget(target: FollowTarget): Promise<boolean> {
  const where = target.type === "topic" ? inTopic(target.id) : byAuthor(target.id);
  return (await countPublicPostsWhere(where)) > 0;
}

/** Applies a verified Save/Follow intent after sign-in, idempotently (research.md R-25). */
export async function applyIntent(accountId: string, intent: Intent | null): Promise<void> {
  if (!intent) return;
  if (intent.kind === "save") {
    if (await isPublicPostId(intent.postId)) await setSaved(accountId, intent.postId, true);
    return;
  }
  const target: FollowTarget = { type: intent.target, id: intent.id };
  if (await isFollowableTarget(target)) await setFollow(accountId, target, true);
}
