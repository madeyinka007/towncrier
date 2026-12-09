import "server-only";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { categories, siteSettings } from "@/server/db/schema";

/** Editor settings (feature 002 data-model.md § site_settings). */
type CategoryRef = { id: string; name: string; slug: string };

export interface SiteSettingsView {
  communityCategory: CategoryRef | null;
  /** Feature 003: the category shown in the homepage Picture News block. */
  pictureNewsCategory: CategoryRef | null;
}

const community = alias(categories, "community_category");
const pictureNews = alias(categories, "picture_news_category");

export async function findSiteSettings(): Promise<SiteSettingsView> {
  const [row] = await db
    .select({
      cId: community.id,
      cName: community.name,
      cSlug: community.slug,
      pId: pictureNews.id,
      pName: pictureNews.name,
      pSlug: pictureNews.slug,
    })
    .from(siteSettings)
    .leftJoin(community, eq(community.id, siteSettings.communityCategoryId))
    .leftJoin(pictureNews, eq(pictureNews.id, siteSettings.pictureNewsCategoryId))
    .where(eq(siteSettings.id, true))
    .limit(1);
  return {
    communityCategory: row?.cId ? { id: row.cId, name: row.cName!, slug: row.cSlug! } : null,
    pictureNewsCategory: row?.pId ? { id: row.pId, name: row.pName!, slug: row.pSlug! } : null,
  };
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

/** Feature 003: sets (or clears, with null) the Picture News category; used by `settings:set`. */
export async function setPictureNewsCategory(categoryId: string | null): Promise<void> {
  await db
    .insert(siteSettings)
    .values({ id: true, pictureNewsCategoryId: categoryId })
    .onConflictDoUpdate({ target: siteSettings.id, set: { pictureNewsCategoryId: categoryId } });
}
