import "server-only";
import { and, eq, lte, sql, type SQL } from "drizzle-orm";
import { posts } from "@/server/db/schema";

/**
 * The ONE definition of "public" (constitution §7.2, data-model.md § posts visibility rule):
 * status is `published` AND `published_at` has passed. Scheduling is a future `published_at`,
 * so scheduled posts appear automatically. Every public post query must use this helper.
 */
export function publishedPostsWhere(): SQL {
  return and(eq(posts.status, "published"), lte(posts.publishedAt, sql`now()`)) as SQL;
}
