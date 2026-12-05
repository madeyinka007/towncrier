import "server-only";
import { and, asc, count, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { authors, follows, posts, postTopics, topics } from "@/server/db/schema";
import { findPublicPostsPage, type PostSummary } from "./posts";
import { publishedPostsWhere } from "./published";

export type FollowTarget = { type: "topic" | "author"; id: string };

const targetWhere = (accountId: string, t: FollowTarget) =>
  and(
    eq(follows.accountId, accountId),
    t.type === "topic" ? eq(follows.topicId, t.id) : eq(follows.authorId, t.id),
  );

/** Follow or unfollow a topic or author (FR-028); idempotent. Never cached. */
export async function setFollow(accountId: string, target: FollowTarget, on: boolean) {
  if (on) {
    await db
      .insert(follows)
      .values({
        accountId,
        topicId: target.type === "topic" ? target.id : null,
        authorId: target.type === "author" ? target.id : null,
      })
      .onConflictDoNothing();
  } else {
    await db.delete(follows).where(targetWhere(accountId, target));
  }
}

export async function isFollowing(accountId: string, target: FollowTarget): Promise<boolean> {
  const [row] = await db
    .select({ id: follows.id })
    .from(follows)
    .where(targetWhere(accountId, target))
    .limit(1);
  return Boolean(row);
}

export async function listFollows(accountId: string) {
  const [topicRows, authorRows] = await Promise.all([
    db
      .select({ id: topics.id, name: topics.name, slug: topics.slug })
      .from(follows)
      .innerJoin(topics, eq(topics.id, follows.topicId))
      .where(eq(follows.accountId, accountId))
      .orderBy(asc(topics.name)),
    db
      .select({ id: authors.id, name: authors.name, slug: authors.slug })
      .from(follows)
      .innerJoin(authors, eq(authors.id, follows.authorId))
      .where(eq(follows.accountId, accountId))
      .orderBy(asc(authors.name)),
  ]);
  return { topics: topicRows, authors: authorRows };
}

/**
 * The Following feed (FR-028, data-model.md § follows): public posts by followed authors or in
 * followed topics, each listed once, newest first.
 */
function feedWhere(accountId: string) {
  const followedAuthors = db
    .select({ id: follows.authorId })
    .from(follows)
    .where(and(eq(follows.accountId, accountId), sql`${follows.authorId} IS NOT NULL`));
  const followedTopicPosts = db
    .select({ id: postTopics.postId })
    .from(postTopics)
    .innerJoin(
      follows,
      and(eq(follows.topicId, postTopics.topicId), eq(follows.accountId, accountId)),
    );
  return or(inArray(posts.authorId, followedAuthors), inArray(posts.id, followedTopicPosts));
}

export async function listFollowingFeed(
  accountId: string,
  page: number,
  pageSize = 12,
): Promise<{ items: PostSummary[]; total: number }> {
  const where = feedWhere(accountId);
  const [items, [totalRow]] = await Promise.all([
    findPublicPostsPage({ where, page, pageSize }),
    db.select({ total: count() }).from(posts).where(and(publishedPostsWhere(), where)),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}
