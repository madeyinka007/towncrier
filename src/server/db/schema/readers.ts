import "server-only";
import { sql } from "drizzle-orm";
import {
  char,
  check,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./columns";
import { authors, posts, topics } from "./content";

/**
 * Optional reader accounts (constitution Principle VI, feature 002 data-model.md § Migration
 * 0007). No passwords, roles or visitor ids; deleting an account cascades to every row below.
 */
export const readerProvider = pgEnum("reader_provider", ["google", "apple"]);

export const readerAccounts = pgTable(
  "reader_accounts",
  {
    id: id(),
    /** Normalized (trimmed, lowercased) and always verified. */
    email: varchar("email", { length: 254 }).notNull(),
    displayName: varchar("display_name", { length: 80 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("reader_accounts_email_lower_idx").on(sql`lower(${t.email})`),
    check("reader_accounts_display_name_length", sql`char_length(${t.displayName}) >= 1`),
  ],
);

export const readerIdentities = pgTable(
  "reader_identities",
  {
    accountId: uuid("account_id")
      .notNull()
      .references(() => readerAccounts.id, { onDelete: "cascade" }),
    provider: readerProvider("provider").notNull(),
    subject: varchar("subject", { length: 255 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.provider, t.subject] }),
    index("reader_identities_account_idx").on(t.accountId),
  ],
);

/** Only the SHA-256 of the cookie token is stored (research.md R-21). */
export const readerSessions = pgTable(
  "reader_sessions",
  {
    tokenHash: char("token_hash", { length: 64 }).primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => readerAccounts.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("reader_sessions_account_idx").on(t.accountId),
    index("reader_sessions_expires_idx").on(t.expiresAt),
  ],
);

/** Emailed single-use sign-in links, stored only as a hash (research.md R-22). */
export const signInTokens = pgTable(
  "sign_in_tokens",
  {
    tokenHash: char("token_hash", { length: 64 }).primaryKey(),
    email: varchar("email", { length: 254 }).notNull(),
    intent: varchar("intent", { length: 200 }),
    nextPath: varchar("next_path", { length: 500 }).notNull().default("/"),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (t) => [index("sign_in_tokens_expires_idx").on(t.expiresAt)],
);

export const savedArticles = pgTable(
  "saved_articles",
  {
    accountId: uuid("account_id")
      .notNull()
      .references(() => readerAccounts.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.accountId, t.postId] }),
    index("saved_articles_account_created_idx").on(t.accountId, t.createdAt.desc()),
  ],
);

export const follows = pgTable(
  "follows",
  {
    id: id(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => readerAccounts.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => authors.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    check("follows_one_target", sql`num_nonnulls(${t.topicId}, ${t.authorId}) = 1`),
    uniqueIndex("follows_account_topic_idx")
      .on(t.accountId, t.topicId)
      .where(sql`${t.topicId} IS NOT NULL`),
    uniqueIndex("follows_account_author_idx")
      .on(t.accountId, t.authorId)
      .where(sql`${t.authorId} IS NOT NULL`),
  ],
);

export type ReaderAccount = typeof readerAccounts.$inferSelect;
