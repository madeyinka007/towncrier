import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import { posts, slugRedirects } from "@/server/db/schema";

/**
 * Snapshot data for the proxy's route gate (research.md R-17). Uncached plain queries; the
 * gate keeps its own short-lived in-process copy.
 */
export interface ArticleState {
  slug: string;
  status: "draft" | "scheduled" | "published" | "archived";
  publishedAt: Date | null;
}

export async function listArticleStates(): Promise<ArticleState[]> {
  return db
    .select({ slug: posts.slug, status: posts.status, publishedAt: posts.publishedAt })
    .from(posts)
    .where(inArray(posts.status, ["published", "archived"]));
}

export async function listRedirects(): Promise<Array<{ fromSlug: string; toSlug: string }>> {
  return db
    .select({ fromSlug: slugRedirects.fromSlug, toSlug: posts.slug })
    .from(slugRedirects)
    .innerJoin(posts, eq(posts.id, slugRedirects.toPostId));
}

/** Same per-category public counts the sitemap uses (one definition). */
export { findCategoryPageCounts as listCategoryPublicCounts } from "./categories";
