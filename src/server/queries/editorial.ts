import "server-only";
import { and, asc, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import {
  authors,
  categories,
  posts,
  postTags,
  postTopics,
  slugRedirects,
  tags,
  topics,
  type NewPost,
  type Post,
} from "@/server/db/schema";
import { slugify } from "@/lib/slug";

/**
 * Editorial write/read queries used ONLY by operator scripts via the publishing service
 * (constitution §7.1). Uncached; every multi-statement write takes a transaction executor.
 */

export async function findPostBySlug(slug: string, executor: Executor = db): Promise<Post | null> {
  const [row] = await executor.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  return row ?? null;
}

/** Feature 003: reads a post and locks its row until the transaction ends (stale-write check). */
export async function lockPostBySlug(slug: string, executor: Executor): Promise<Post | null> {
  const [row] = await executor.select().from(posts).where(eq(posts.slug, slug)).for("update");
  return row ?? null;
}

export async function lockPostById(id: string, executor: Executor): Promise<Post | null> {
  const [row] = await executor.select().from(posts).where(eq(posts.id, id)).for("update");
  return row ?? null;
}

export async function countPostTags(postId: string, executor: Executor = db): Promise<number> {
  const [row] = await executor
    .select({ n: count() })
    .from(postTags)
    .where(eq(postTags.postId, postId));
  return row?.n ?? 0;
}

export async function insertPost(values: NewPost, executor: Executor): Promise<Post> {
  const [row] = await executor.insert(posts).values(values).returning();
  if (!row) throw new Error("insert failed");
  return row;
}

export async function updatePost(
  id: string,
  values: Partial<NewPost>,
  executor: Executor,
): Promise<Post> {
  const [row] = await executor.update(posts).set(values).where(eq(posts.id, id)).returning();
  if (!row) throw new Error("update failed");
  return row;
}

export async function replacePostTags(
  postId: string,
  tagIds: string[],
  executor: Executor,
): Promise<void> {
  await executor.delete(postTags).where(eq(postTags.postId, postId));
  if (tagIds.length)
    await executor.insert(postTags).values(tagIds.map((tagId) => ({ postId, tagId })));
}

export async function replacePostTopics(
  postId: string,
  topicIds: string[],
  executor: Executor,
): Promise<void> {
  await executor.delete(postTopics).where(eq(postTopics.postId, postId));
  if (topicIds.length)
    await executor.insert(postTopics).values(topicIds.map((topicId) => ({ postId, topicId })));
}

/** Tag and topic ids of a post, for cache revalidation of the term pages (feature 002). */
export async function findPostTermIds(
  postId: string,
  executor: Executor = db,
): Promise<{ tagIds: string[]; topicIds: string[] }> {
  const [tagRows, topicRows] = await Promise.all([
    executor.select({ id: postTags.tagId }).from(postTags).where(eq(postTags.postId, postId)),
    executor
      .select({ id: postTopics.topicId })
      .from(postTopics)
      .where(eq(postTopics.postId, postId)),
  ]);
  return { tagIds: tagRows.map((r) => r.id), topicIds: topicRows.map((r) => r.id) };
}

export async function insertSlugRedirect(
  fromSlug: string,
  toPostId: string,
  executor: Executor,
): Promise<void> {
  await executor
    .insert(slugRedirects)
    .values({ fromSlug, toPostId })
    .onConflictDoUpdate({ target: slugRedirects.fromSlug, set: { toPostId } });
}

export async function findCategoryIdBySlug(slug: string, executor: Executor = db) {
  const [row] = await executor
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, slug))
    .limit(1);
  return row?.id ?? null;
}

export async function findAuthorIdBySlug(slug: string, executor: Executor = db) {
  const [row] = await executor
    .select({ id: authors.id })
    .from(authors)
    .where(eq(authors.slug, slug))
    .limit(1);
  return row?.id ?? null;
}

/** Tags are created on import if missing (contracts/operator-cli.md). */
export async function ensureTags(
  names: string[],
  executor: Executor,
): Promise<Array<{ id: string; name: string }>> {
  const unique = [...new Map(names.map((n) => [slugify(n), n])).entries()];
  if (unique.length === 0) return [];
  return executor
    .insert(tags)
    .values(unique.map(([slug, name]) => ({ slug, name })))
    .onConflictDoUpdate({ target: tags.slug, set: { slug: sql`excluded.slug` } })
    .returning({ id: tags.id, name: tags.name });
}

/** Topics must already exist (contracts/operator-cli.md). Returns ids and the names not found. */
export async function findTopicsByName(names: string[], executor: Executor = db) {
  if (names.length === 0) return { found: [] as Array<{ id: string }>, missing: [] as string[] };
  const slugs = names.map(slugify);
  const rows = await executor
    .select({ id: topics.id, slug: topics.slug })
    .from(topics)
    .where(inArray(topics.slug, slugs));
  const have = new Set(rows.map((r) => r.slug));
  return { found: rows, missing: names.filter((n) => !have.has(slugify(n))) };
}

export interface PostListRow {
  slug: string;
  title: string;
  status: Post["status"];
  publishedAt: Date | null;
  category: string;
  isFeatured: boolean;
}

export async function listPostsForOperator(filters: {
  status?: Post["status"];
  categorySlug?: string;
}): Promise<PostListRow[]> {
  const where: SQL[] = [];
  if (filters.status) where.push(eq(posts.status, filters.status));
  if (filters.categorySlug) where.push(eq(categories.slug, filters.categorySlug));
  return db
    .select({
      slug: posts.slug,
      title: posts.title,
      status: posts.status,
      publishedAt: posts.publishedAt,
      category: categories.name,
      isFeatured: posts.isFeatured,
    })
    .from(posts)
    .innerJoin(categories, eq(categories.id, posts.categoryId))
    .where(where.length ? sql.join(where, sql` and `) : undefined)
    .orderBy(desc(posts.publishedAt), asc(posts.title))
    .limit(500);
}

// --- taxonomy & authors -------------------------------------------------------------------------

export async function upsertCategory(values: {
  name: string;
  slug: string;
  description?: string | null;
  navOrder?: number;
  inNav?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImagePublicId?: string | null;
}) {
  const { slug, ...rest } = values;
  const set = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  const [row] = await db
    .insert(categories)
    .values(values)
    .onConflictDoUpdate({ target: categories.slug, set })
    .returning({ id: categories.id, slug: categories.slug });
  if (!row) throw new Error(`could not upsert category ${slug}`);
  return row;
}

export async function upsertTag(name: string) {
  const [row] = await db
    .insert(tags)
    .values({ name, slug: slugify(name) })
    .onConflictDoUpdate({ target: tags.slug, set: { name } })
    .returning({ id: tags.id, slug: tags.slug });
  return row;
}

export async function upsertTopic(values: {
  name: string;
  description?: string | null;
  isFeatured?: boolean;
}) {
  const set = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
  const [row] = await db
    .insert(topics)
    .values({ ...values, slug: slugify(values.name) })
    .onConflictDoUpdate({ target: topics.slug, set })
    .returning({ id: topics.id, slug: topics.slug });
  return row;
}

/**
 * A published post in the topic that may become its key story (data-model.md
 * § topics.key_post_id), or null.
 */
export async function findKeyStoryCandidate(postSlug: string, topicId: string) {
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .innerJoin(postTopics, and(eq(postTopics.postId, posts.id), eq(postTopics.topicId, topicId)))
    .where(and(eq(posts.slug, postSlug), eq(posts.status, "published")))
    .limit(1);
  return row ?? null;
}

export async function setTopicKeyPost(topicId: string, postId: string | null): Promise<void> {
  await db.update(topics).set({ keyPostId: postId }).where(eq(topics.id, topicId));
}

export async function upsertAuthor(values: {
  name: string;
  bio?: string | null;
  avatarPublicId?: string | null;
  /** Feature 002 data-model.md § authors.role and authors.joined_year. */
  role?: string | null;
  joinedYear?: number | null;
}) {
  const set = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
  const [row] = await db
    .insert(authors)
    .values({ ...values, slug: slugify(values.name) })
    .onConflictDoUpdate({ target: authors.slug, set })
    .returning({ id: authors.id, slug: authors.slug });
  return row;
}
