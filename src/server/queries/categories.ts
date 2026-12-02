import "server-only";
import { and, asc, count, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { categories, posts } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

export interface NavCategory {
  id: string;
  name: string;
  slug: string;
}

/** Primary navigation, from the database (constitution Principle III). Uncached. */
export async function findNavCategories(): Promise<NavCategory[]> {
  return db
    .select({ id: categories.id, name: categories.name, slug: categories.slug })
    .from(categories)
    .where(eq(categories.inNav, true))
    .orderBy(asc(categories.navOrder), asc(categories.name));
}

export async function listNavCategories(): Promise<NavCategory[]> {
  "use cache";
  cacheLife("days");
  cacheTag("nav");
  return findNavCategories();
}

export interface CategoryDetail extends NavCategory {
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImagePublicId: string | null;
  canonicalUrl: string | null;
}

export async function findCategoryBySlug(slug: string): Promise<CategoryDetail | null> {
  const [row] = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      seoTitle: categories.seoTitle,
      seoDescription: categories.seoDescription,
      ogImagePublicId: categories.ogImagePublicId,
      canonicalUrl: categories.canonicalUrl,
    })
    .from(categories)
    .where(eq(categories.slug, slug))
    .limit(1);
  return row ?? null;
}

export async function getCategoryBySlug(slug: string): Promise<CategoryDetail | null> {
  "use cache";
  cacheLife("days");
  cacheTag("nav");
  const category = await findCategoryBySlug(slug);
  if (category) cacheTag(`category:${category.id}`);
  return category;
}

/** Public post count per category, for sitemap pagination entries (§9.4). */
export async function findCategoryPageCounts(): Promise<
  Array<{ slug: string; publicCount: number }>
> {
  return db
    .select({ slug: categories.slug, publicCount: count(posts.id) })
    .from(categories)
    .leftJoin(posts, and(eq(posts.categoryId, categories.id), publishedPostsWhere()))
    .groupBy(categories.slug, categories.navOrder)
    .orderBy(asc(categories.navOrder));
}

export async function listCategoryPageCounts() {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", "nav");
  return findCategoryPageCounts();
}
