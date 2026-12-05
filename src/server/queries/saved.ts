import "server-only";
import { and, count, desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { authors, categories, posts, savedArticles } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";
import type { PostSummary } from "./posts";

/** A reader's saved list (FR-027). Unpublished posts are hidden, not deleted. Never cached. */
export async function setSaved(accountId: string, postId: string, on: boolean): Promise<void> {
  if (on) {
    await db.insert(savedArticles).values({ accountId, postId }).onConflictDoNothing();
  } else {
    await db
      .delete(savedArticles)
      .where(and(eq(savedArticles.accountId, accountId), eq(savedArticles.postId, postId)));
  }
}

export async function isSaved(accountId: string, postId: string): Promise<boolean> {
  const [row] = await db
    .select({ postId: savedArticles.postId })
    .from(savedArticles)
    .where(and(eq(savedArticles.accountId, accountId), eq(savedArticles.postId, postId)))
    .limit(1);
  return Boolean(row);
}

export async function listSaved(
  accountId: string,
  page: number,
  pageSize = 12,
): Promise<{ items: PostSummary[]; total: number }> {
  const where = and(eq(savedArticles.accountId, accountId), publishedPostsWhere());
  const [items, [totalRow]] = await Promise.all([
    db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        excerpt: posts.excerpt,
        featuredImagePublicId: posts.featuredImagePublicId,
        featuredImageAlt: posts.featuredImageAlt,
        publishedAt: posts.publishedAt,
        updatedAt: posts.updatedAt,
        wordCount: posts.wordCount,
        commentCount: posts.commentCount,
        viewCount: posts.viewCount,
        likeCount: posts.likeCount,
        categoryName: categories.name,
        categorySlug: categories.slug,
        authorName: authors.name,
        authorSlug: authors.slug,
      })
      .from(savedArticles)
      .innerJoin(posts, eq(posts.id, savedArticles.postId))
      .innerJoin(categories, eq(categories.id, posts.categoryId))
      .innerJoin(authors, eq(authors.id, posts.authorId))
      .where(where)
      .orderBy(desc(savedArticles.createdAt), desc(posts.id))
      .limit(pageSize)
      .offset((Math.max(1, page) - 1) * pageSize),
    db
      .select({ total: count() })
      .from(savedArticles)
      .innerJoin(posts, eq(posts.id, savedArticles.postId))
      .where(where),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}
