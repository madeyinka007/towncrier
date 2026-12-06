import "server-only";
import { and, asc, count, desc, eq, max, ne, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { authors, posts, postTags, postTopics, tags, topics } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

export interface TaxonomyTerm {
  id: string;
  name: string;
  slug: string;
}

export async function findTagsForPost(postId: string): Promise<TaxonomyTerm[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(postTags)
    .innerJoin(tags, eq(tags.id, postTags.tagId))
    .where(eq(postTags.postId, postId))
    .orderBy(asc(tags.name));
}

export async function findTopicsForPost(postId: string): Promise<TaxonomyTerm[]> {
  return db
    .select({ id: topics.id, name: topics.name, slug: topics.slug })
    .from(postTopics)
    .innerJoin(topics, eq(topics.id, postTopics.topicId))
    .where(eq(postTopics.postId, postId))
    .orderBy(asc(topics.name));
}

export async function listTagsForPost(postId: string): Promise<TaxonomyTerm[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("tags", `post:${postId}`);
  return findTagsForPost(postId);
}

export async function listTopicsForPost(postId: string): Promise<TaxonomyTerm[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("topics", `post:${postId}`);
  return findTopicsForPost(postId);
}

export interface FeaturedTopic extends TaxonomyTerm {
  description: string | null;
}

export async function findFeaturedTopics(): Promise<FeaturedTopic[]> {
  return db
    .select({
      id: topics.id,
      name: topics.name,
      slug: topics.slug,
      description: topics.description,
    })
    .from(topics)
    .where(eq(topics.isFeatured, true))
    .orderBy(asc(topics.name));
}

export async function listFeaturedTopics(): Promise<FeaturedTopic[]> {
  "use cache";
  cacheLife("days");
  cacheTag("topics");
  return findFeaturedTopics();
}

// ---------------------------------------------------------------------------------------------
// Feature 002: tag and topic pages, homepage tag cloud and hot topics (data-model.md § topics,
// § tags). Counts and dates are derived from public posts, never stored.
// ---------------------------------------------------------------------------------------------

export interface TermWithCount extends TaxonomyTerm {
  publicCount: number;
}

export interface TopicView extends TermWithCount {
  description: string | null;
  keyPostId: string | null;
  lastUpdated: Date | null;
}

export interface TagView extends TermWithCount {
  latestPublishedAt: Date | null;
}

const topicColumns = {
  id: topics.id,
  name: topics.name,
  slug: topics.slug,
  description: topics.description,
  keyPostId: topics.keyPostId,
  publicCount: count(posts.id),
  lastUpdated: max(posts.updatedAt),
};

function topicsWithCounts() {
  return db
    .select(topicColumns)
    .from(topics)
    .innerJoin(postTopics, eq(postTopics.topicId, topics.id))
    .innerJoin(posts, and(eq(posts.id, postTopics.postId), publishedPostsWhere()))
    .groupBy(topics.id);
}

/** A topic with at least one public post, or null (empty topics are 404, research.md R-29). */
export async function findTopicBySlug(slug: string): Promise<TopicView | null> {
  const [row] = await topicsWithCounts().where(eq(topics.slug, slug)).limit(1);
  return row ?? null;
}

/** Featured topics with public posts ("Hot topics"), optionally excluding one. */
export async function findHotTopics(limit: number, excludeId?: string): Promise<TopicView[]> {
  return topicsWithCounts()
    .where(
      excludeId
        ? and(eq(topics.isFeatured, true), ne(topics.id, excludeId))
        : eq(topics.isFeatured, true),
    )
    .orderBy(desc(count(posts.id)), asc(topics.name))
    .limit(limit);
}

/** Topics containing public posts with this tag ("Part of these hot topics"). */
export async function findTopicsForTag(tagId: string, limit = 3): Promise<TopicView[]> {
  return topicsWithCounts()
    .where(
      sql`${topics.id} in (select pt.topic_id from post_topics pt join post_tags x on x.post_id = pt.post_id where x.tag_id = ${tagId})`,
    )
    .orderBy(desc(count(posts.id)), asc(topics.name))
    .limit(limit);
}

export async function findTagBySlug(slug: string): Promise<TagView | null> {
  const [row] = await db
    .select({
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
      publicCount: count(posts.id),
      latestPublishedAt: max(posts.publishedAt),
    })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, and(eq(posts.id, postTags.postId), publishedPostsWhere()))
    .where(eq(tags.slug, slug))
    .groupBy(tags.id)
    .limit(1);
  return row ?? null;
}

/** Tags with the most public posts (homepage tag cloud). */
export async function findTopTags(limit: number): Promise<TermWithCount[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug, publicCount: count(posts.id) })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, and(eq(posts.id, postTags.postId), publishedPostsWhere()))
    .groupBy(tags.id)
    .orderBy(desc(count(posts.id)), asc(tags.name))
    .limit(limit);
}

/** Tags used on a topic's public posts, most used first ("Tags in this topic"). */
export async function findTagsInTopic(topicId: string, limit = 12): Promise<TermWithCount[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug, publicCount: count(posts.id) })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, and(eq(posts.id, postTags.postId), publishedPostsWhere()))
    .innerJoin(postTopics, and(eq(postTopics.postId, posts.id), eq(postTopics.topicId, topicId)))
    .groupBy(tags.id)
    .orderBy(desc(count(posts.id)), asc(tags.name))
    .limit(limit);
}

/**
 * Related tags: those appearing most often on the same public posts, top 8, excluding the tag
 * itself, ties broken by name (data-model.md § tags).
 */
export async function findRelatedTags(tagId: string, limit = 8): Promise<TermWithCount[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug, publicCount: count(posts.id) })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, and(eq(posts.id, postTags.postId), publishedPostsWhere()))
    .where(
      and(
        ne(tags.id, tagId),
        sql`${posts.id} in (select post_id from post_tags where tag_id = ${tagId})`,
      ),
    )
    .groupBy(tags.id)
    .orderBy(desc(count(posts.id)), asc(tags.name))
    .limit(limit);
}

// Cached wrappers (tags per research.md R-26 / data-model.md § Cache tags) -----------------------

export async function getTopicBySlug(slug: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "topics");
  const topic = await findTopicBySlug(slug);
  if (topic) cacheTag(`topic:${topic.id}`);
  else cacheLife("seconds");
  return topic;
}

export async function listHotTopics(limit: number, excludeId?: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "topics");
  return findHotTopics(limit, excludeId);
}

export async function listTopicsForTag(tagId: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "topics", `tag:${tagId}`);
  return findTopicsForTag(tagId);
}

export async function getTagBySlug(slug: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "tags");
  const tag = await findTagBySlug(slug);
  if (tag) cacheTag(`tag:${tag.id}`);
  else cacheLife("seconds");
  return tag;
}

export async function listTopTags(limit: number) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "tags");
  return findTopTags(limit);
}

export async function listTagsInTopic(topicId: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "tags", `topic:${topicId}`);
  return findTagsInTopic(topicId);
}

export async function listRelatedTags(tagId: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "tags", `tag:${tagId}`);
  return findRelatedTags(tagId);
}

// Sitemap (feature 002): every topic, tag and author with public posts --------------------------

export interface SitemapTerm {
  slug: string;
  publicCount: number;
  lastModified: Date | null;
}

export async function findSitemapTerms(): Promise<{
  topics: SitemapTerm[];
  tags: SitemapTerm[];
  authors: SitemapTerm[];
}> {
  const cols = { publicCount: count(posts.id), lastModified: max(posts.updatedAt) };
  const [topicRows, tagRows, authorRows] = await Promise.all([
    db
      .select({ slug: topics.slug, ...cols })
      .from(topics)
      .innerJoin(postTopics, eq(postTopics.topicId, topics.id))
      .innerJoin(posts, and(eq(posts.id, postTopics.postId), publishedPostsWhere()))
      .groupBy(topics.slug)
      .orderBy(asc(topics.slug)),
    db
      .select({ slug: tags.slug, ...cols })
      .from(tags)
      .innerJoin(postTags, eq(postTags.tagId, tags.id))
      .innerJoin(posts, and(eq(posts.id, postTags.postId), publishedPostsWhere()))
      .groupBy(tags.slug)
      .orderBy(asc(tags.slug)),
    db
      .select({ slug: authors.slug, ...cols })
      .from(authors)
      .innerJoin(posts, and(eq(posts.authorId, authors.id), publishedPostsWhere()))
      .groupBy(authors.slug)
      .orderBy(asc(authors.slug)),
  ]);
  return { topics: topicRows, tags: tagRows, authors: authorRows };
}

export async function listSitemapTerms() {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "topics", "tags", "authors");
  return findSitemapTerms();
}
