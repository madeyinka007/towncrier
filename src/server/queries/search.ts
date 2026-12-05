import "server-only";
import { and, count, desc, eq, exists, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db/client";
import { authors, categories, posts, postTags, postTopics, tags, topics } from "@/server/db/schema";
import { PAGE_SIZE, type PostSummary } from "./posts";
import { publishedPostsWhere } from "./published";

/**
 * PostgreSQL full-text search over data-model.md `posts.search_vector` (constitution §8.1,
 * research.md R-04). Query text is always a bound parameter to websearch_to_tsquery.
 */
export interface SearchInput {
  q?: string;
  tagSlug?: string;
  topicSlug?: string;
  categorySlug?: string;
  page: number;
}

export interface SearchResult {
  results: PostSummary[];
  total: number;
}

export async function searchPosts({
  q,
  tagSlug,
  topicSlug,
  categorySlug,
  page,
}: SearchInput): Promise<SearchResult> {
  const query = q ? sql`websearch_to_tsquery('english', ${q})` : null;
  const filters: Array<SQL | undefined> = [publishedPostsWhere()];
  if (query) filters.push(sql`${posts.searchVector} @@ ${query}`);
  if (tagSlug) {
    filters.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(postTags)
          .innerJoin(tags, eq(tags.id, postTags.tagId))
          .where(and(eq(postTags.postId, posts.id), eq(tags.slug, tagSlug))),
      ),
    );
  }
  if (topicSlug) {
    filters.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(postTopics)
          .innerJoin(topics, eq(topics.id, postTopics.topicId))
          .where(and(eq(postTopics.postId, posts.id), eq(topics.slug, topicSlug))),
      ),
    );
  }
  if (categorySlug) {
    filters.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(categories)
          .where(and(eq(categories.id, posts.categoryId), eq(categories.slug, categorySlug))),
      ),
    );
  }
  const where = and(...filters);
  const order = query
    ? [desc(sql`ts_rank(${posts.searchVector}, ${query})`), desc(posts.publishedAt)]
    : [desc(posts.publishedAt)];

  const [results, [totalRow]] = await Promise.all([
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
      .from(posts)
      .innerJoin(categories, eq(categories.id, posts.categoryId))
      .innerJoin(authors, eq(authors.id, posts.authorId))
      .where(where)
      .orderBy(...order)
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(posts).where(where),
  ]);
  return { results, total: totalRow?.total ?? 0 };
}

export async function findTagName(slug: string): Promise<string | null> {
  const [row] = await db.select({ name: tags.name }).from(tags).where(eq(tags.slug, slug)).limit(1);
  return row?.name ?? null;
}

export async function findTopicName(slug: string): Promise<string | null> {
  const [row] = await db
    .select({ name: topics.name })
    .from(topics)
    .where(eq(topics.slug, slug))
    .limit(1);
  return row?.name ?? null;
}
