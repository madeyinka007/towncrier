import "server-only";
import { and, asc, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, type Executor } from "@/server/db/client";
import { comments, posts, type Comment } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

export const COMMENTS_PAGE_SIZE = 50;

/** Public comment shape — never includes data-model.md `comments.author_email` or `ip_hash`. */
export interface PublicComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: Date;
}

export async function findApprovedComments(postId: string, page: number): Promise<PublicComment[]> {
  return db
    .select({
      id: comments.id,
      authorName: comments.authorName,
      body: comments.body,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .where(and(eq(comments.postId, postId), eq(comments.status, "approved")))
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .limit(COMMENTS_PAGE_SIZE)
    .offset((Math.max(1, page) - 1) * COMMENTS_PAGE_SIZE);
}

export async function countApprovedComments(postId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(comments)
    .where(and(eq(comments.postId, postId), eq(comments.status, "approved")));
  return row?.n ?? 0;
}

export async function getApprovedComments(postId: string, page: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag(`post:${postId}`);
  const [items, total] = await Promise.all([
    findApprovedComments(postId, page),
    countApprovedComments(postId),
  ]);
  return { items, total };
}

export async function isPublicPost(postId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.id, postId), publishedPostsWhere()))
    .limit(1);
  return Boolean(row);
}

export async function findDuplicate(
  postId: string,
  bodyHash: string,
  since: Date,
): Promise<boolean> {
  const [row] = await db
    .select({ id: comments.id })
    .from(comments)
    .where(
      and(
        eq(comments.postId, postId),
        eq(comments.bodyHash, bodyHash),
        gte(comments.createdAt, since),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function insertComment(values: typeof comments.$inferInsert): Promise<Comment> {
  const [row] = await db.insert(comments).values(values).returning();
  if (!row) throw new Error("insert failed");
  return row;
}

/**
 * Moderation (data-model.md § State transitions › Comment): `posts.comment_count` counts approved
 * comments only and changes in the same transaction as the status change.
 */
export async function setCommentStatus(
  ids: string[],
  status: Comment["status"],
  /** Feature 003: runs inside the same transaction (the change log). */
  inTransaction?: (
    tx: Executor,
    changed: Array<{ id: string; postId: string; from: Comment["status"] }>,
  ) => Promise<void>,
): Promise<Array<{ id: string; postId: string; from: Comment["status"] }>> {
  if (ids.length === 0) return [];
  return db.transaction(async (tx) => {
    const current = await tx
      .select({ id: comments.id, postId: comments.postId, status: comments.status })
      .from(comments)
      .where(inArray(comments.id, ids))
      .for("update");
    for (const c of current) {
      if (c.status === status) continue;
      await tx
        .update(comments)
        .set({ status, moderatedAt: new Date() })
        .where(eq(comments.id, c.id));
      const delta = (status === "approved" ? 1 : 0) - (c.status === "approved" ? 1 : 0);
      if (delta !== 0) {
        await tx
          .update(posts)
          .set({ commentCount: sql`greatest(${posts.commentCount} + ${delta}, 0)` })
          .where(eq(posts.id, c.postId));
      }
    }
    const rows = current.map((c) => ({ id: c.id, postId: c.postId, from: c.status }));
    if (inTransaction)
      await inTransaction(
        tx,
        rows.filter((r) => r.from !== status),
      );
    return rows;
  });
}

export interface ModerationRow {
  id: string;
  postSlug: string;
  authorName: string;
  authorEmail: string | null;
  body: string;
  status: Comment["status"];
  createdAt: Date;
}

export async function listCommentsForModeration(filters: {
  status?: Comment["status"];
  postSlug?: string;
}): Promise<ModerationRow[]> {
  const where = [
    filters.status ? eq(comments.status, filters.status) : undefined,
    filters.postSlug ? eq(posts.slug, filters.postSlug) : undefined,
  ].filter(Boolean);
  return db
    .select({
      id: comments.id,
      postSlug: posts.slug,
      authorName: comments.authorName,
      authorEmail: comments.authorEmail,
      body: comments.body,
      status: comments.status,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .innerJoin(posts, eq(posts.id, comments.postId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(comments.createdAt))
    .limit(200);
}
