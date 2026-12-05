import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  authors,
  posts,
  postTags,
  postTopics,
  slugRedirects,
  tags,
  topics,
} from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

/**
 * Snapshot data for the proxy's route gate (research.md R-17). Uncached plain queries; the
 * gate keeps its own short-lived in-process copy.
 */
export interface ArticleState {
  slug: string;
  status: "draft" | "scheduled" | "published" | "archived";
  publishedAt: Date | null;
}

export async function listArticleStates(): Promise<ArticleState[]> {
  return db
    .select({ slug: posts.slug, status: posts.status, publishedAt: posts.publishedAt })
    .from(posts)
    .where(inArray(posts.status, ["published", "archived"]));
}

export async function listRedirects(): Promise<Array<{ fromSlug: string; toSlug: string }>> {
  return db
    .select({ fromSlug: slugRedirects.fromSlug, toSlug: posts.slug })
    .from(slugRedirects)
    .innerJoin(posts, eq(posts.id, slugRedirects.toPostId));
}

/** Same per-category public counts the sitemap uses (one definition). */
export { findCategoryPageCounts as listCategoryPublicCounts } from "./categories";

export interface TermCount {
  slug: string;
  publicCount: number;
}

/** Topics with at least one public post, and their counts (feature 002; empty topics are 404). */
export async function listTopicPublicCounts(): Promise<TermCount[]> {
  return db
    .select({ slug: topics.slug, publicCount: count(posts.id) })
    .from(topics)
    .innerJoin(postTopics, eq(postTopics.topicId, topics.id))
    .innerJoin(posts, and(eq(posts.id, postTopics.postId), publishedPostsWhere()))
    .groupBy(topics.slug);
}

export async function listTagPublicCounts(): Promise<TermCount[]> {
  return db
    .select({ slug: tags.slug, publicCount: count(posts.id) })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, and(eq(posts.id, postTags.postId), publishedPostsWhere()))
    .groupBy(tags.slug);
}

export async function listAuthorPublicCounts(): Promise<TermCount[]> {
  return db
    .select({ slug: authors.slug, publicCount: count(posts.id) })
    .from(authors)
    .innerJoin(posts, and(eq(posts.authorId, authors.id), publishedPostsWhere()))
    .groupBy(authors.slug);
}
