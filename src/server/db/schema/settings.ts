import "server-only";
import { sql } from "drizzle-orm";
import { boolean, check, pgTable, uuid } from "drizzle-orm/pg-core";
import { updatedAt } from "./columns";
import { categories } from "./content";

/**
 * Single-row editor settings (feature 002 data-model.md § site_settings). The `id = true` CHECK
 * keeps it to one row; it is changed only by `npm run settings:set`.
 */
export const siteSettings = pgTable(
  "site_settings",
  {
    id: boolean("id").primaryKey().default(true),
    /** Category shown in the homepage Community block; NULL hides the block (FR-007). */
    communityCategoryId: uuid("community_category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    /** Feature 003: category shown in the homepage Picture News block; NULL hides it. */
    pictureNewsCategoryId: uuid("picture_news_category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    updatedAt: updatedAt(),
  },
  (t) => [check("site_settings_single_row", sql`${t.id} = true`)],
);

export type SiteSettings = typeof siteSettings.$inferSelect;
