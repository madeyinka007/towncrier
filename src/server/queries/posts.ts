import "server-only";
import {
  aliasedTable,
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, type Executor } from "@/server/db/client";
import {
  authors,
  categories,
  posts,
  postTags,
  postTopics,
  postViewEvents,
} from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

/**
 * Post read queries. Each plain `find*`/`list*` function is uncached and safe to call from
 * scripts and tests; the `get*` wrappers add `"use cache"` for pages (research.md R-03, R-16).
 * List queries select card columns only — never `body_markdown` (constitution §6.5).
 */
export const PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;

const summaryColumns = {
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
};

export type PostSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  featuredImagePublicId: string | null;
  featuredImageAlt: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  wordCount: number;
  commentCount: number;
  viewCount: number;
  likeCount: number;
  categoryName: string;
  categorySlug: string;
  authorName: string;
  authorSlug: string;
};

function summaryQuery(executor: Executor = db) {
  return executor
    .select(summaryColumns)
    .from(posts)
    .innerJoin(categories, eq(categories.id, posts.categoryId))
    .innerJoin(authors, eq(authors.id, posts.authorId));
}

const clampLimit = (limit: number) => Math.max(1, Math.min(MAX_PAGE_SIZE, Math.floor(limit)));

// ---------------------------------------------------------------------------------------------
// Article detail
// ---------------------------------------------------------------------------------------------

export type PostDetail = PostSummary & {
  categoryId: string;
  authorId: string;
  authorBio: string | null;
  authorRole: string | null;
  authorAvatarPublicId: string | null;
  /** Feature 002: shown under the headline (falls back to the excerpt) and as the photo caption. */
  standfirst: string | null;
  leadCaption: string | null;
  bodyMarkdown: string;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImagePublicId: string | null;
  canonicalUrl: string | null;
};

export async function findPublicPostBySlug(slug: string): Promise<PostDetail | null> {
  const [row] = await db
    .select({
      ...summaryColumns,
      categoryId: posts.categoryId,
      authorId: posts.authorId,
      authorBio: authors.bio,
      authorRole: authors.role,
      authorAvatarPublicId: authors.avatarPublicId,
      standfirst: posts.standfirst,
      leadCaption: posts.leadCaption,
      bodyMarkdown: posts.bodyMarkdown,
      seoTitle: posts.seoTitle,
      seoDescription: posts.seoDescription,
      ogImagePublicId: posts.ogImagePublicId,
      canonicalUrl: posts.canonicalUrl,
    })
    .from(posts)
    .innerJoin(categories, eq(categories.id, posts.categoryId))
    .innerJoin(authors, eq(authors.id, posts.authorId))
    .where(and(eq(posts.slug, slug), publishedPostsWhere()))
    .limit(1);
  return row ?? null;
}

export async function getPublicPostBySlug(slug: string): Promise<PostDetail | null> {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts");
  const post = await findPublicPostBySlug(slug);
  if (post) {
    cacheTag(`post:${post.id}`, `category:${post.categoryId}`, `author:${post.authorId}`);
  } else {
    // Never pin a miss: a scheduled post must render as soon as its time passes (§7.2).
    cacheLife("seconds");
  }
  return post;
}

/** Previous (older) and next (newer) public posts in the same category. */
export async function findPostNeighbors(post: {
  id: string;
  categoryId: string;
  publishedAt: Date | null;
}): Promise<{ previous: PostSummary | null; next: PostSummary | null }> {
  if (!post.publishedAt) return { previous: null, next: null };
  const base = and(
    publishedPostsWhere(),
    eq(posts.categoryId, post.categoryId),
    ne(posts.id, post.id),
  );
  const [previous] = await summaryQuery()
    .where(and(base, lt(posts.publishedAt, post.publishedAt)))
    .orderBy(desc(posts.publishedAt))
    .limit(1);
  const [next] = await summaryQuery()
    .where(and(base, gt(posts.publishedAt, post.publishedAt)))
    .orderBy(posts.publishedAt)
    .limit(1);
  return { previous: previous ?? null, next: next ?? null };
}

export async function getPostNeighbors(post: {
  id: string;
  categoryId: string;
  publishedAt: Date | null;
}) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `category:${post.categoryId}`);
  return findPostNeighbors(post);
}

/**
 * Related posts (constitution §8.7): ranked by shared tags + topics, then same category, then
 * recency; excludes the current post. Candidates must share a tag/topic or the category.
 */
export async function findRelatedPosts(
  post: { id: string; categoryId: string },
  limit = 4,
): Promise<PostSummary[]> {
  const otherTags = aliasedTable(postTags, "other_tags");
  const otherTopics = aliasedTable(postTopics, "other_topics");
  const sharedTags = sql<number>`(
    select count(*)::int from ${postTags} ${otherTags}
    where ${otherTags.postId} = ${posts.id}
      and ${otherTags.tagId} in (select ${postTags.tagId} from ${postTags} where ${postTags.postId} = ${post.id})
  )`;
  const sharedTopics = sql<number>`(
    select count(*)::int from ${postTopics} ${otherTopics}
    where ${otherTopics.postId} = ${posts.id}
      and ${otherTopics.topicId} in (select ${postTopics.topicId} from ${postTopics} where ${postTopics.postId} = ${post.id})
  )`;
  const score = sql<number>`(${sharedTags} + ${sharedTopics})`;
  const sameCategory = sql<number>`case when ${posts.categoryId} = ${post.categoryId} then 1 else 0 end`;
  return summaryQuery()
    .where(
      and(
        publishedPostsWhere(),
        ne(posts.id, post.id),
        or(eq(posts.categoryId, post.categoryId), sql`${score} > 0`),
      ),
    )
    .orderBy(desc(score), desc(sameCategory), desc(posts.publishedAt))
    .limit(clampLimit(limit));
}

// ---------------------------------------------------------------------------------------------
// Listings (homepage, category pages)
// ---------------------------------------------------------------------------------------------

export async function findFeaturedPosts(limit: number): Promise<PostSummary[]> {
  return summaryQuery()
    .where(and(publishedPostsWhere(), eq(posts.isFeatured, true)))
    .orderBy(desc(posts.publishedAt))
    .limit(clampLimit(limit));
}

export async function findLatestPosts(
  limit: number,
  excludeIds: string[] = [],
): Promise<PostSummary[]> {
  return summaryQuery()
    .where(
      and(publishedPostsWhere(), excludeIds.length ? notInArray(posts.id, excludeIds) : undefined),
    )
    .orderBy(desc(posts.publishedAt))
    .limit(clampLimit(limit));
}

/** The newest `perCategory` public posts of each category, in one query (no N+1, §6.5). */
export async function findLatestByCategories(
  categoryIds: string[],
  perCategory: number,
): Promise<Map<string, PostSummary[]>> {
  const result = new Map<string, PostSummary[]>(categoryIds.map((id) => [id, []]));
  if (categoryIds.length === 0) return result;
  const ranked = db
    .select({
      id: posts.id,
      rank: sql<number>`row_number() over (partition by ${posts.categoryId} order by ${posts.publishedAt} desc)`.as(
        "rank",
      ),
    })
    .from(posts)
    .where(and(publishedPostsWhere(), inArray(posts.categoryId, categoryIds)))
    .as("ranked");
  const rows = await db
    .select({ ...summaryColumns, categoryId: posts.categoryId })
    .from(posts)
    .innerJoin(ranked, eq(ranked.id, posts.id))
    .innerJoin(categories, eq(categories.id, posts.categoryId))
    .innerJoin(authors, eq(authors.id, posts.authorId))
    .where(sql`${ranked.rank} <= ${clampLimit(perCategory)}`)
    .orderBy(desc(posts.publishedAt));
  for (const { categoryId, ...row } of rows) result.get(categoryId)?.push(row);
  return result;
}

export async function findPostsByCategory(
  categoryId: string,
  page: number,
): Promise<PostSummary[]> {
  return summaryQuery()
    .where(and(publishedPostsWhere(), eq(posts.categoryId, categoryId)))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(PAGE_SIZE)
    .offset((Math.max(1, page) - 1) * PAGE_SIZE);
}

export async function countPostsByCategory(categoryId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(posts)
    .where(and(publishedPostsWhere(), eq(posts.categoryId, categoryId)));
  return row?.total ?? 0;
}

/** Most counted views in the last 7 days among public posts (constitution §8.4). */
export async function findTrendingPosts(
  limit: number,
  now: Date = new Date(),
  filter?: SQL,
): Promise<PostSummary[]> {
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString().slice(0, 10);
  const views = db
    .select({ postId: postViewEvents.postId, views: count().as("views") })
    .from(postViewEvents)
    .where(gte(postViewEvents.viewDate, since))
    .groupBy(postViewEvents.postId)
    .as("recent_views");
  return db
    .select(summaryColumns)
    .from(posts)
    .innerJoin(views, eq(views.postId, posts.id))
    .innerJoin(categories, eq(categories.id, posts.categoryId))
    .innerJoin(authors, eq(authors.id, posts.authorId))
    .where(filter ? and(publishedPostsWhere(), filter) : publishedPostsWhere())
    .orderBy(desc(views.views), desc(posts.publishedAt))
    .limit(clampLimit(limit));
}

// Cached wrappers for pages ------------------------------------------------------------------

export async function listFeaturedPosts(limit: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts");
  return findFeaturedPosts(limit);
}

export async function listLatestPosts(limit: number, excludeIds: string[] = []) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts");
  return findLatestPosts(limit, excludeIds);
}

export async function listLatestByCategories(categoryIds: string[], perCategory: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", ...categoryIds.map((id) => `category:${id}`));
  // Maps are not serialisable by the cache; return entries.
  return [...(await findLatestByCategories(categoryIds, perCategory)).entries()];
}

export async function listPostsByCategory(categoryId: string, page: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `category:${categoryId}`);
  return findPostsByCategory(categoryId, page);
}

export async function getCategoryPostCount(categoryId: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `category:${categoryId}`);
  return countPostsByCategory(categoryId);
}

export async function listTrendingPosts(limit: number) {
  "use cache";
  cacheLife("trending");
  cacheTag("trending", "posts");
  return findTrendingPosts(limit);
}

// ---------------------------------------------------------------------------------------------
// Sitemap (constitution §9.4)
// ---------------------------------------------------------------------------------------------

export async function findSitemapPosts(
  offset: number,
  limit: number,
): Promise<Array<{ slug: string; updatedAt: Date }>> {
  return db
    .select({ slug: posts.slug, updatedAt: posts.updatedAt })
    .from(posts)
    .where(publishedPostsWhere())
    .orderBy(desc(posts.publishedAt), posts.id)
    .offset(offset)
    .limit(limit);
}

export async function countPublicPosts(): Promise<number> {
  const [row] = await db.select({ total: count() }).from(posts).where(publishedPostsWhere());
  return row?.total ?? 0;
}

export async function listSitemapPosts(offset: number, limit: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts");
  return findSitemapPosts(offset, limit);
}

export async function getPublicPostCount() {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts");
  return countPublicPosts();
}

// ---------------------------------------------------------------------------------------------
// Shared helpers for listing queries
// ---------------------------------------------------------------------------------------------

export function publicSummaryQuery(where?: SQL) {
  return summaryQuery().where(where ? and(publishedPostsWhere(), where) : publishedPostsWhere());
}

// ---------------------------------------------------------------------------------------------
// Generic paginated listings (feature 002: category, topic, tag, author; research.md R-29)
// ---------------------------------------------------------------------------------------------

export type ListingOrder = "newest" | "most-read" | "oldest";

const orderFor = (sort: ListingOrder) => {
  switch (sort) {
    // "Most read" as a sort option orders by all-time views (research.md R-29).
    case "most-read":
      return [desc(posts.viewCount), desc(posts.publishedAt), desc(posts.id)];
    case "oldest":
      return [sql`${posts.publishedAt} asc`, sql`${posts.id} asc`];
    default:
      return [desc(posts.publishedAt), desc(posts.id)];
  }
};

/** One page of public posts matching `where`, in the given order (pagination is stable by id). */
export async function findPublicPostsPage(input: {
  where?: SQL;
  sort?: ListingOrder;
  page: number;
  pageSize: number;
}): Promise<PostSummary[]> {
  const size = clampLimit(input.pageSize);
  return publicSummaryQuery(input.where)
    .orderBy(...orderFor(input.sort ?? "newest"))
    .limit(size)
    .offset((Math.max(1, input.page) - 1) * size);
}

export async function countPublicPostsWhere(where?: SQL): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(posts)
    .where(where ? and(publishedPostsWhere(), where) : publishedPostsWhere());
  return row?.total ?? 0;
}

/** Post ids in a topic or with a tag, for use as a `where` filter. */
export const inTopic = (topicId: string): SQL =>
  inArray(
    posts.id,
    db.select({ id: postTopics.postId }).from(postTopics).where(eq(postTopics.topicId, topicId)),
  );

export const withTag = (tagId: string): SQL =>
  inArray(
    posts.id,
    db.select({ id: postTags.postId }).from(postTags).where(eq(postTags.tagId, tagId)),
  );

export const inCategory = (categoryId: string): SQL => eq(posts.categoryId, categoryId);
export const byAuthor = (authorId: string): SQL => eq(posts.authorId, authorId);

// Cached listing pages (feature 002). Sort and filter values are validated by the caller
// (src/server/services/listing.ts); page sizes come from src/server/services/page-sizes.ts.

export async function listCategoryPage(
  categoryId: string,
  sort: ListingOrder,
  page: number,
  pageSize: number,
) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `category:${categoryId}`);
  return findPublicPostsPage({ where: inCategory(categoryId), sort, page, pageSize });
}

export async function listTopicPage(
  topicId: string,
  sort: ListingOrder,
  page: number,
  pageSize: number,
) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `topic:${topicId}`);
  return findPublicPostsPage({ where: inTopic(topicId), sort, page, pageSize });
}

export async function listTagPage(
  tagId: string,
  sort: ListingOrder,
  page: number,
  pageSize: number,
) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `tag:${tagId}`);
  return findPublicPostsPage({ where: withTag(tagId), sort, page, pageSize });
}

/** An author's posts, optionally limited to one category (the author page filter). */
export async function listAuthorPage(
  authorId: string,
  categoryId: string | null,
  page: number,
  pageSize: number,
) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `author:${authorId}`);
  const where = categoryId ? and(byAuthor(authorId), inCategory(categoryId)) : byAuthor(authorId);
  const [items, total] = await Promise.all([
    findPublicPostsPage({ where, page, pageSize }),
    countPublicPostsWhere(where),
  ]);
  return { items, total };
}

/** "Most read" lists: the 7-day view ranking, optionally within a category or by an author. */
export async function listTrendingWithin(
  scope: { categoryId?: string; authorId?: string },
  limit: number,
) {
  "use cache";
  cacheLife("trending");
  cacheTag("trending", "posts");
  const filter = scope.categoryId
    ? inCategory(scope.categoryId)
    : scope.authorId
      ? byAuthor(scope.authorId)
      : undefined;
  return findTrendingPosts(limit, new Date(), filter);
}

/** The newest public posts in a category (category page hero tiles). */
export async function listNewestInCategory(categoryId: string, limit: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `category:${categoryId}`);
  return findPublicPostsPage({ where: inCategory(categoryId), page: 1, pageSize: limit });
}

/**
 * "Key stories" for a topic page (FR-016, data-model.md § topics.key_post_id): the editor-chosen
 * key story when it is public and still in the topic, otherwise the newest; then the next newest
 * stories in the topic to fill `count`.
 */
export async function findTopicKeyStories(
  topicId: string,
  keyPostId: string | null,
  count: number,
): Promise<PostSummary[]> {
  const newest = await findPublicPostsPage({
    where: inTopic(topicId),
    page: 1,
    pageSize: count + 1,
  });
  if (keyPostId) {
    const [key] = await publicSummaryQuery(and(eq(posts.id, keyPostId), inTopic(topicId))).limit(1);
    if (key) return [key, ...newest.filter((p) => p.id !== key.id)].slice(0, count);
  }
  return newest.slice(0, count);
}

export async function listTopicKeyStories(
  topicId: string,
  keyPostId: string | null,
  count: number,
) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `topic:${topicId}`);
  return findTopicKeyStories(topicId, keyPostId, count);
}
