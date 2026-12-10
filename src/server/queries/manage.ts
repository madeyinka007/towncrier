import "server-only";
import { and, asc, count, desc, eq, gt, ilike, lte, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  authors,
  categories,
  comments,
  posts,
  postTags,
  postTopics,
  tags,
  topics,
  type Post,
} from "@/server/db/schema";

/**
 * Read queries for the /manage route (feature 003 contracts/routes.md). Never cached: editors
 * must see the current state, and the route renders per request.
 */

export async function countManageOverview(now: Date = new Date()) {
  const [[drafts], [scheduled], [pending]] = await Promise.all([
    db.select({ n: count() }).from(posts).where(eq(posts.status, "draft")),
    db
      .select({ n: count() })
      .from(posts)
      .where(and(eq(posts.status, "published"), gt(posts.publishedAt, now))),
    db.select({ n: count() }).from(comments).where(eq(comments.status, "pending")),
  ]);
  return { drafts: drafts?.n ?? 0, scheduled: scheduled?.n ?? 0, pendingComments: pending?.n ?? 0 };
}

/** Matches a UUID before it reaches a uuid column (a malformed id is a 404, not a 500). */
export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// ---- Posts (feature 003 US2) ---------------------------------------------------------------

export const MANAGE_POSTS_PER_PAGE = 25;
export const MANAGE_STATUSES = ["draft", "scheduled", "published", "archived"] as const;
export type ManageStatus = (typeof MANAGE_STATUSES)[number];

/** "Scheduled" is derived: published with a future published_at (data-model.md § Post). */
export function displayStatus(
  status: Post["status"],
  publishedAt: Date | null,
  now: Date = new Date(),
): ManageStatus {
  if (status === "published" && publishedAt && publishedAt > now) return "scheduled";
  if (status === "scheduled") return "scheduled";
  return status;
}

function statusWhere(status: ManageStatus | undefined, now: Date) {
  switch (status) {
    case "draft":
      return eq(posts.status, "draft");
    case "archived":
      return eq(posts.status, "archived");
    case "scheduled":
      return and(eq(posts.status, "published"), gt(posts.publishedAt, now));
    case "published":
      return and(eq(posts.status, "published"), lte(posts.publishedAt, now));
    default:
      return undefined;
  }
}

export async function listManagePosts(
  filter: { status?: ManageStatus; q?: string; page?: number },
  now: Date = new Date(),
) {
  const page = Math.max(1, filter.page ?? 1);
  const q = filter.q?.trim();
  const where = and(
    statusWhere(filter.status, now),
    q ? ilike(posts.title, `%${q.replace(/[%_\\]/g, "\\$&")}%`) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: posts.id,
        title: posts.title,
        slug: posts.slug,
        status: posts.status,
        publishedAt: posts.publishedAt,
        updatedAt: posts.updatedAt,
        isFeatured: posts.isFeatured,
        category: categories.name,
        author: authors.name,
      })
      .from(posts)
      .innerJoin(categories, eq(categories.id, posts.categoryId))
      .innerJoin(authors, eq(authors.id, posts.authorId))
      .where(where)
      .orderBy(desc(posts.updatedAt))
      .limit(MANAGE_POSTS_PER_PAGE)
      .offset((page - 1) * MANAGE_POSTS_PER_PAGE),
    db.select({ n: count() }).from(posts).where(where),
  ]);
  return {
    rows: rows.map((r) => ({ ...r, display: displayStatus(r.status, r.publishedAt, now) })),
    total: total?.n ?? 0,
    page,
    pages: Math.max(1, Math.ceil((total?.n ?? 0) / MANAGE_POSTS_PER_PAGE)),
  };
}

export async function getManagePost(id: string) {
  if (!isUuid(id)) return null;
  const [post] = await db
    .select({
      post: posts,
      categorySlug: categories.slug,
      authorSlug: authors.slug,
    })
    .from(posts)
    .innerJoin(categories, eq(categories.id, posts.categoryId))
    .innerJoin(authors, eq(authors.id, posts.authorId))
    .where(eq(posts.id, id))
    .limit(1);
  if (!post) return null;
  const [tagRows, topicRows] = await Promise.all([
    db
      .select({ name: tags.name })
      .from(postTags)
      .innerJoin(tags, eq(tags.id, postTags.tagId))
      .where(eq(postTags.postId, id))
      .orderBy(asc(tags.name)),
    db
      .select({ name: topics.name })
      .from(postTopics)
      .innerJoin(topics, eq(topics.id, postTopics.topicId))
      .where(eq(postTopics.postId, id))
      .orderBy(asc(topics.name)),
  ]);
  return {
    ...post.post,
    categorySlug: post.categorySlug,
    authorSlug: post.authorSlug,
    tagNames: tagRows.map((t) => t.name),
    topicNames: topicRows.map((t) => t.name),
    display: displayStatus(post.post.status, post.post.publishedAt),
  };
}

export type ManagePost = NonNullable<Awaited<ReturnType<typeof getManagePost>>>;

export async function listCategoryOptions() {
  return db
    .select({ value: categories.slug, label: categories.name })
    .from(categories)
    .orderBy(asc(categories.name));
}

export async function listTopicNames(): Promise<string[]> {
  const rows = await db.select({ name: topics.name }).from(topics).orderBy(asc(topics.name));
  return rows.map((r) => r.name);
}

export async function listAuthorOptions() {
  return db
    .select({ value: authors.slug, label: authors.name })
    .from(authors)
    .orderBy(asc(authors.name));
}

// ---- Categories, tags, topics, authors (feature 003 US3) ------------------------------------

export async function listManageCategories() {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      inNav: categories.inNav,
      navOrder: categories.navOrder,
      updatedAt: categories.updatedAt,
      posts: sql<number>`(SELECT count(*)::int FROM ${posts} WHERE ${posts.categoryId} = ${categories.id})`,
    })
    .from(categories)
    .orderBy(desc(categories.inNav), asc(categories.navOrder), asc(categories.name));
}

export async function getManageCategory(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return row ?? null;
}

export const MANAGE_TAGS_PER_PAGE = 50;

export async function listManageTags(filter: { q?: string; page?: number }) {
  const page = Math.max(1, filter.page ?? 1);
  const q = filter.q?.trim();
  const where = q ? ilike(tags.name, `%${q.replace(/[%_\\]/g, "\\$&")}%`) : undefined;
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: tags.id,
        name: tags.name,
        slug: tags.slug,
        posts: sql<number>`(SELECT count(*)::int FROM ${postTags} WHERE ${postTags.tagId} = ${tags.id})`,
      })
      .from(tags)
      .where(where)
      .orderBy(asc(tags.name))
      .limit(MANAGE_TAGS_PER_PAGE)
      .offset((page - 1) * MANAGE_TAGS_PER_PAGE),
    db.select({ n: count() }).from(tags).where(where),
  ]);
  return {
    rows,
    page,
    pages: Math.max(1, Math.ceil((total?.n ?? 0) / MANAGE_TAGS_PER_PAGE)),
  };
}

export async function getManageTag(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(tags).where(eq(tags.id, id)).limit(1);
  return row ?? null;
}

export async function listTagOptions(exceptId?: string) {
  const rows = await db
    .select({ value: tags.id, label: tags.name })
    .from(tags)
    .orderBy(asc(tags.name));
  return rows.filter((r) => r.value !== exceptId);
}

export async function listManageTopics() {
  return db
    .select({
      id: topics.id,
      name: topics.name,
      slug: topics.slug,
      isFeatured: topics.isFeatured,
      posts: sql<number>`(SELECT count(*)::int FROM ${postTopics} WHERE ${postTopics.topicId} = ${topics.id})`,
    })
    .from(topics)
    .orderBy(asc(topics.name));
}

export async function getManageTopic(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ topic: topics, keyPostSlug: posts.slug })
    .from(topics)
    .leftJoin(posts, eq(posts.id, topics.keyPostId))
    .where(eq(topics.id, id))
    .limit(1);
  return row ? { ...row.topic, keyPostSlug: row.keyPostSlug } : null;
}

export async function listManageAuthors() {
  return db
    .select({
      id: authors.id,
      name: authors.name,
      slug: authors.slug,
      role: authors.role,
      posts: sql<number>`(SELECT count(*)::int FROM ${posts} WHERE ${posts.authorId} = ${authors.id})`,
    })
    .from(authors)
    .orderBy(asc(authors.name));
}

export async function getManageAuthor(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(authors).where(eq(authors.id, id)).limit(1);
  return row ?? null;
}

// ---- Comments (feature 003 FR-014) ----------------------------------------------------------

export const COMMENT_STATUSES = ["pending", "approved", "rejected", "spam"] as const;
export type CommentStatus = (typeof COMMENT_STATUSES)[number];

/** Comments in a status, oldest first, with their article. Never shows the author's email. */
export async function listManageComments(status: CommentStatus, limit = 100) {
  return db
    .select({
      id: comments.id,
      authorName: comments.authorName,
      body: comments.body,
      status: comments.status,
      createdAt: comments.createdAt,
      postTitle: posts.title,
      postSlug: posts.slug,
    })
    .from(comments)
    .innerJoin(posts, eq(posts.id, comments.postId))
    .where(eq(comments.status, status))
    .orderBy(asc(comments.createdAt))
    .limit(limit);
}
