import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { categories, siteSettings } from "@/server/db/schema";

/** Editor settings (feature 002 data-model.md § site_settings). */
export interface SiteSettingsView {
  communityCategory: { id: string; name: string; slug: string } | null;
}

export async function findSiteSettings(): Promise<SiteSettingsView> {
  const [row] = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug })
    .from(siteSettings)
    .leftJoin(categories, eq(categories.id, siteSettings.communityCategoryId))
    .where(eq(siteSettings.id, true))
    .limit(1);
  return { communityCategory: row?.id ? { id: row.id, name: row.name!, slug: row.slug! } : null };
}

export async function getSiteSettings(): Promise<SiteSettingsView> {
  "use cache";
  cacheLife("days");
  cacheTag("settings");
  return findSiteSettings();
}

/** Sets (or clears, with null) the Community block's category; used by `settings:set`. */
export async function setCommunityCategory(categoryId: string | null): Promise<void> {
  await db
    .insert(siteSettings)
    .values({ id: true, communityCategoryId: categoryId })
    .onConflictDoUpdate({ target: siteSettings.id, set: { communityCategoryId: categoryId } });
}
