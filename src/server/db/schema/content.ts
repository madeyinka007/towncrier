import "server-only";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  type AnyPgColumn,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, seoColumns, slug, slugCheck, tsvector, updatedAt } from "./columns";

/** Byline records — content, not accounts (data-model.md § authors). */
export const authors = pgTable(
  "authors",
  {
    id: id(),
    name: varchar("name", { length: 80 }).notNull(),
    slug: slug(),
    bio: varchar("bio", { length: 500 }),
    avatarPublicId: varchar("avatar_public_id", { length: 255 }),
    /** e.g. "City reporter" (feature 002 data-model.md § authors). */
    role: varchar("role", { length: 60 }),
    joinedYear: smallint("joined_year"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("authors_slug_format", slugCheck("slug")),
    check("authors_name_length", sql`char_length(${t.name}) >= 1`),
    check(
      "authors_joined_year_range",
      sql`${t.joinedYear} IS NULL OR ${t.joinedYear} BETWEEN 1900 AND 2100`,
    ),
  ],
);

/** Navigation sections (data-model.md § categories). */
export const categories = pgTable(
  "categories",
  {
    id: id(),
    name: varchar("name", { length: 60 }).notNull().unique(),
    slug: slug(),
    description: varchar("description", { length: 300 }),
    navOrder: integer("nav_order").notNull().default(0),
    inNav: boolean("in_nav").notNull().default(true),
    ...seoColumns(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("categories_slug_format", slugCheck("slug")),
    index("categories_nav_idx").on(t.inNav, t.navOrder),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: id(),
    name: varchar("name", { length: 60 }).notNull().unique(),
    slug: slug(),
    /** Feature 003: optimistic concurrency for /manage edits (research.md R-07). */
    updatedAt: updatedAt(),
  },
  () => [check("tags_slug_format", slugCheck("slug"))],
);

export const topics = pgTable(
  "topics",
  {
    id: id(),
    name: varchar("name", { length: 60 }).notNull().unique(),
    slug: slug(),
    description: varchar("description", { length: 300 }),
    isFeatured: boolean("is_featured").notNull().default(false),
    /**
     * Editor-chosen "Key stories" item; used only while that post is published and in the topic,
     * otherwise the topic page falls back to its newest post (feature 002 data-model.md § topics).
     */
    keyPostId: uuid("key_post_id").references((): AnyPgColumn => posts.id, {
      onDelete: "set null",
    }),
    /** Feature 003: optimistic concurrency for /manage edits (research.md R-07). */
    updatedAt: updatedAt(),
  },
  () => [check("topics_slug_format", slugCheck("slug"))],
);

/**
 * `scheduled` exists because constitution §6.2 lists it, but the app never writes it:
 * scheduling is `published` with a future `published_at` (data-model.md § posts visibility rule).
 */
export const postStatus = pgEnum("post_status", ["draft", "scheduled", "published", "archived"]);

export const posts = pgTable(
  "posts",
  {
    id: id(),
    slug: slug(),
    title: varchar("title", { length: 110 }).notNull(),
    excerpt: varchar("excerpt", { length: 200 }).notNull(),
    bodyMarkdown: text("body_markdown").notNull(),
    featuredImagePublicId: varchar("featured_image_public_id", { length: 255 }),
    featuredImageAlt: varchar("featured_image_alt", { length: 250 }),
    /** Shown under the headline; falls back to `excerpt` (feature 002 FR-012). */
    standfirst: varchar("standfirst", { length: 300 }),
    /** Lead-photo caption; only valid when a featured image is set. */
    leadCaption: varchar("lead_caption", { length: 250 }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => authors.id, { onDelete: "restrict" }),
    status: postStatus("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    updatedAt: updatedAt(),
    createdAt: createdAt(),
    isFeatured: boolean("is_featured").notNull().default(false),
    likeCount: integer("like_count").notNull().default(0),
    viewCount: integer("view_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    wordCount: integer("word_count").notNull().default(0),
    tagText: text("tag_text").notNull().default(""),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`setweight(to_tsvector('english', coalesce(title, '')), 'A') || setweight(to_tsvector('english', coalesce(excerpt, '') || ' ' || coalesce(tag_text, '')), 'B') || setweight(to_tsvector('english', coalesce(body_markdown, '')), 'C')`,
    ),
    ...seoColumns(),
  },
  (t) => [
    check("posts_slug_format", slugCheck("slug")),
    check(
      "posts_image_alt_required",
      sql`${t.featuredImagePublicId} IS NULL OR ${t.featuredImageAlt} IS NOT NULL`,
    ),
    check(
      "posts_published_at_required",
      sql`${t.status} NOT IN ('published', 'scheduled') OR ${t.publishedAt} IS NOT NULL`,
    ),
    check(
      "posts_lead_caption_needs_image",
      sql`${t.leadCaption} IS NULL OR ${t.featuredImagePublicId} IS NOT NULL`,
    ),
    check(
      "posts_counters_non_negative",
      sql`${t.likeCount} >= 0 AND ${t.viewCount} >= 0 AND ${t.commentCount} >= 0`,
    ),
    index("posts_status_published_idx").on(t.status, t.publishedAt.desc()),
    index("posts_category_status_published_idx").on(t.categoryId, t.status, t.publishedAt.desc()),
    index("posts_featured_published_idx")
      .on(t.isFeatured, t.publishedAt.desc())
      .where(sql`${t.status} = 'published'`),
    index("posts_search_vector_idx").using("gin", t.searchVector),
    index("posts_author_status_published_idx").on(t.authorId, t.status, t.publishedAt.desc()),
    index("posts_view_count_idx")
      .on(t.viewCount.desc())
      .where(sql`${t.status} = 'published'`),
  ],
);

export const postTags = pgTable(
  "post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.tagId] }),
    index("post_tags_tag_idx").on(t.tagId, t.postId),
  ],
);

export const postTopics = pgTable(
  "post_topics",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.topicId] }),
    index("post_topics_topic_idx").on(t.topicId, t.postId),
  ],
);

/** Retired article slugs → current post, served as 308 (data-model.md § slug_redirects, §9.5). */
export const slugRedirects = pgTable(
  "slug_redirects",
  {
    fromSlug: varchar("from_slug", { length: 80 }).primaryKey(),
    toPostId: uuid("to_post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    check("slug_redirects_slug_format", slugCheck("from_slug")),
    index("slug_redirects_to_idx").on(t.toPostId),
  ],
);

export const TERM_KINDS = ["category", "tag", "topic", "author"] as const;
export type TermKind = (typeof TERM_KINDS)[number];

/**
 * Retired archive slugs → current slug, served as 308 (feature 003 data-model.md
 * § term_redirects, research.md R-10). Re-pointed on every rename so redirects never chain.
 */
export const termRedirects = pgTable(
  "term_redirects",
  {
    kind: varchar("kind", { length: 10 }).notNull().$type<TermKind>(),
    fromSlug: varchar("from_slug", { length: 80 }).notNull(),
    toSlug: varchar("to_slug", { length: 80 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.fromSlug] }),
    check("term_redirects_kind", sql.raw(`kind IN ('category', 'tag', 'topic', 'author')`)),
    check("term_redirects_from_format", slugCheck("from_slug")),
    check("term_redirects_to_format", slugCheck("to_slug")),
    check("term_redirects_no_loop", sql`${t.fromSlug} <> ${t.toSlug}`),
    index("term_redirects_to_idx").on(t.kind, t.toSlug),
  ],
);

export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type Author = typeof authors.$inferSelect;
export type Tag = typeof tags.$inferSelect;
export type Topic = typeof topics.$inferSelect;
