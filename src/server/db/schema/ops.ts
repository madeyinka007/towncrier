import "server-only";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt } from "./columns";

/** Fixed-window rate-limit counters (data-model.md § rate_limits, constitution §11.4). */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: varchar("key", { length: 200 }).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

/** Allowed values (feature 003 data-model.md § content_changes). */
export const CHANGE_SOURCES = ["manage", "script"] as const;
export const CHANGE_ENTITIES = [
  "post",
  "category",
  "tag",
  "topic",
  "author",
  "comment",
  "image",
  "settings",
] as const;
export const CHANGE_ACTIONS = [
  "create",
  "update",
  "publish",
  "schedule",
  "unpublish",
  "archive",
  "restore",
  "feature",
  "unfeature",
  "rename_slug",
  "merge",
  "delete",
  "moderate",
  "upload",
  "reorder",
] as const;

const inList = (column: string, values: readonly string[]) =>
  sql.raw(`${column} IN (${values.map((v) => `'${v}'`).join(", ")})`);

/**
 * One row per editorial change through the shared services (feature 003 data-model.md
 * § content_changes, constitution v4 §7.1). Written in the same transaction as the change;
 * pruned after 180 days. `ip_hash` only for `manage`, never a raw IP (Principle VI).
 */
export const contentChanges = pgTable(
  "content_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: varchar("source", { length: 10 }).notNull().$type<(typeof CHANGE_SOURCES)[number]>(),
    entity: varchar("entity", { length: 20 }).notNull().$type<(typeof CHANGE_ENTITIES)[number]>(),
    entityId: varchar("entity_id", { length: 255 }).notNull(),
    action: varchar("action", { length: 20 }).notNull().$type<(typeof CHANGE_ACTIONS)[number]>(),
    summary: varchar("summary", { length: 500 }).notNull(),
    ipHash: varchar("ip_hash", { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [
    check("content_changes_source", inList("source", CHANGE_SOURCES)),
    check("content_changes_entity", inList("entity", CHANGE_ENTITIES)),
    check("content_changes_action", inList("action", CHANGE_ACTIONS)),
    check("content_changes_script_no_ip", sql`${t.source} = 'manage' OR ${t.ipHash} IS NULL`),
    index("content_changes_item_idx").on(t.entity, t.entityId, t.createdAt.desc()),
    index("content_changes_created_idx").on(t.createdAt),
    index("content_changes_uploads_idx")
      .on(t.entity, t.action)
      .where(sql`${t.entity} = 'image' AND ${t.action} = 'upload'`),
  ],
);

export type ContentChange = typeof contentChanges.$inferSelect;
