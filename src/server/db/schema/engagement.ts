import "server-only";
import { sql } from "drizzle-orm";
import {
  char,
  check,
  date,
  index,
  pgEnum,
  pgTable,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { posts } from "./content";

/**
 * One counted view per (post, visitor, UTC day) — data-model.md § post_view_events, §8.4.
 * Also the source for "trending" (most views in the last 7 days).
 */
export const postViewEvents = pgTable(
  "post_view_events",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id").notNull(),
    viewDate: date("view_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("post_view_events_post_visitor_day_unique").on(t.postId, t.visitorId, t.viewDate),
    index("post_view_events_post_date_idx").on(t.postId, t.viewDate),
  ],
);

/** One like per (post, anonymous visitor) — data-model.md § post_likes, constitution §8.3. */
export const postLikes = pgTable(
  "post_likes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("post_likes_post_visitor_unique").on(t.postId, t.visitorId)],
);

export const commentStatus = pgEnum("comment_status", ["pending", "approved", "rejected", "spam"]);

/**
 * Reader comments, pre-moderated (data-model.md § comments, constitution §8.5). Plain text only.
 * `author_email` is never selected by public queries; `ip_hash` is an HMAC, never a raw IP.
 */
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorName: varchar("author_name", { length: 80 }).notNull(),
    authorEmail: varchar("author_email", { length: 254 }),
    body: varchar("body", { length: 2000 }).notNull(),
    bodyHash: char("body_hash", { length: 64 }).notNull(),
    status: commentStatus("status").notNull().default("pending"),
    ipHash: char("ip_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
  },
  (t) => [
    check("comments_author_name_length", sql`char_length(${t.authorName}) between 1 and 80`),
    check("comments_body_length", sql`char_length(${t.body}) between 2 and 2000`),
    index("comments_post_status_created_idx").on(t.postId, t.status, t.createdAt),
    index("comments_post_hash_created_idx").on(t.postId, t.bodyHash, t.createdAt),
  ],
);

export type Comment = typeof comments.$inferSelect;
