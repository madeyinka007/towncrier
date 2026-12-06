import "server-only";
import { and, asc, count, desc, eq, max, ne } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { authors, categories, posts } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

/**
 * Author pages (feature 002 FR-019/FR-020, data-model.md § authors). Article count and covered
 * categories are derived from public posts, never entered by hand.
 */
export interface AuthorView {
  id: string;
  name: string;
  slug: string;
  bio: string | null;
  avatarPublicId: string | null;
  role: string | null;
  joinedYear: number | null;
  publicCount: number;
  latestPublishedAt: Date | null;
}

export interface CoveredCategory {
  id: string;
  name: string;
  slug: string;
  publicCount: number;
}

const authorColumns = {
  id: authors.id,
  name: authors.name,
  slug: authors.slug,
  bio: authors.bio,
  avatarPublicId: authors.avatarPublicId,
  role: authors.role,
  joinedYear: authors.joinedYear,
  publicCount: count(posts.id),
  latestPublishedAt: max(posts.publishedAt),
};

function authorsWithCounts() {
  return db
    .select(authorColumns)
    .from(authors)
    .innerJoin(posts, and(eq(posts.authorId, authors.id), publishedPostsWhere()))
    .groupBy(authors.id);
}

/** An author with at least one public post, or null (others are 404, research.md R-29). */
export async function findAuthorBySlug(slug: string): Promise<AuthorView | null> {
  const [row] = await authorsWithCounts().where(eq(authors.slug, slug)).limit(1);
  return row ?? null;
}

/** Categories the author writes in, most used first. */
export async function findAuthorCategories(authorId: string): Promise<CoveredCategory[]> {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      publicCount: count(posts.id),
    })
    .from(categories)
    .innerJoin(
      posts,
      and(eq(posts.categoryId, categories.id), eq(posts.authorId, authorId), publishedPostsWhere()),
    )
    .groupBy(categories.id)
    .orderBy(desc(count(posts.id)), asc(categories.name));
}

/** Other reporters with public posts ("More reporters"), most active first. */
export async function findOtherReporters(excludeId: string, limit = 3): Promise<AuthorView[]> {
  return authorsWithCounts()
    .where(ne(authors.id, excludeId))
    .orderBy(desc(count(posts.id)), asc(authors.name))
    .limit(limit);
}

export async function getAuthorBySlug(slug: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "authors");
  const author = await findAuthorBySlug(slug);
  if (author) cacheTag(`author:${author.id}`);
  else cacheLife("seconds");
  return author;
}

export async function listAuthorCategories(authorId: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `author:${authorId}`);
  return findAuthorCategories(authorId);
}

export async function listOtherReporters(excludeId: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "authors");
  return findOtherReporters(excludeId);
}
