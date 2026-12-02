import "server-only";
import { and, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { posts, slugRedirects } from "@/server/db/schema";
import { publishedPostsWhere } from "./published";

/** Current slug for a retired slug, only when the target is public (constitution §9.5). */
export async function findRedirectTarget(fromSlug: string): Promise<string | null> {
  const [row] = await db
    .select({ slug: posts.slug })
    .from(slugRedirects)
    .innerJoin(posts, eq(posts.id, slugRedirects.toPostId))
    .where(and(eq(slugRedirects.fromSlug, fromSlug), publishedPostsWhere()))
    .limit(1);
  return row?.slug ?? null;
}

export async function getRedirectTarget(fromSlug: string): Promise<string | null> {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts");
  const target = await findRedirectTarget(fromSlug);
  if (!target) cacheLife("seconds");
  return target;
}
