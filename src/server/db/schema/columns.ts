import "server-only";
import { sql } from "drizzle-orm";
import { customType, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/** Slug CHECK shared by every slugged table (data-model.md slug pattern). */
export const slugCheck = (column: string) => sql.raw(`${column} ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'`);

export const id = () => uuid("id").primaryKey().defaultRandom();
export const slug = () => varchar("slug", { length: 80 }).notNull().unique();
export const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
export const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

/** SEO override columns on posts and categories (data-model.md, constitution §6.2). */
export const seoColumns = () => ({
  seoTitle: varchar("seo_title", { length: 60 }),
  seoDescription: varchar("seo_description", { length: 160 }),
  ogImagePublicId: varchar("og_image_public_id", { length: 255 }),
  canonicalUrl: varchar("canonical_url", { length: 500 }),
});
