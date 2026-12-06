import "server-only";
import { sql } from "drizzle-orm";
import { char, check, index, pgEnum, pgTable, text, uuid, varchar } from "drizzle-orm/pg-core";
import { createdAt, id } from "./columns";
import { authors } from "./content";

export const tipStatus = pgEnum("tip_status", ["new", "read", "spam"]);

/**
 * Reader tips for the newsroom (feature 002 data-model.md § tips, constitution §8.9). Never shown
 * publicly; handled with the `tips:*` operator scripts and pruned after TIP_RETENTION_DAYS.
 */
export const tips = pgTable(
  "tips",
  {
    id: id(),
    message: text("message").notNull(),
    name: varchar("name", { length: 80 }),
    contactEmail: varchar("contact_email", { length: 254 }),
    authorId: uuid("author_id").references(() => authors.id, { onDelete: "set null" }),
    source: varchar("source", { length: 200 }).notNull(),
    ipHash: char("ip_hash", { length: 64 }).notNull(),
    messageHash: char("message_hash", { length: 64 }).notNull(),
    status: tipStatus("status").notNull().default("new"),
    createdAt: createdAt(),
  },
  (t) => [
    check("tips_message_length", sql`char_length(${t.message}) BETWEEN 10 AND 5000`),
    index("tips_status_created_idx").on(t.status, t.createdAt.desc()),
    index("tips_duplicate_idx").on(t.ipHash, t.messageHash, t.createdAt),
    index("tips_created_idx").on(t.createdAt),
  ],
);

export type Tip = typeof tips.$inferSelect;
export type NewTip = typeof tips.$inferInsert;
