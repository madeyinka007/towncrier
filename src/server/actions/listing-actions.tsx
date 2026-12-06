"use server";
import "server-only";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { PostCard } from "@/components/article/PostCard";
import { env } from "@/config/env";
import { ipHashFrom } from "@/lib/ip-hash";
import { slugParam } from "@/lib/params";
import { listTagPage } from "@/server/queries/posts";
import { getTagBySlug } from "@/server/queries/taxonomy";
import { isWithinLimit } from "@/server/services/rate-limit";
import { parseSort, totalPages } from "@/server/services/listing";
import { PAGE_SIZES } from "@/server/services/page-sizes";

export type LoadMoreResult =
  | { ok: true; items: ReactNode; nextPage: number | null }
  | { ok: false; code: "NOT_FOUND" | "RATE_LIMITED" };

/**
 * Tag page "Load more" (contracts/server-actions.md `loadMoreTagPosts`, research.md R-30).
 * Read-only: returns the next page as server-rendered cards so the client never duplicates card
 * markup. Without JavaScript the button is a plain link to `?page=N`.
 */
export async function loadMoreTagPosts(
  rawSlug: string,
  rawSort: string,
  rawPage: number,
): Promise<LoadMoreResult> {
  const slug = slugParam.safeParse(rawSlug);
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 1000 ? rawPage : null;
  if (!slug.success || page === null) return { ok: false, code: "NOT_FOUND" };
  const ipHash = ipHashFrom(
    await headers(),
    env.TRUSTED_PROXY_HEADER,
    env.IP_HASH_SECRET,
    env.TRUSTED_PROXY_HOPS,
  );
  if (!(await isWithinLimit("load_more", ipHash))) return { ok: false, code: "RATE_LIMITED" };
  const tag = await getTagBySlug(slug.data);
  if (!tag) return { ok: false, code: "NOT_FOUND" };
  const pages = totalPages(tag.publicCount, PAGE_SIZES.tag);
  if (page > pages) return { ok: false, code: "NOT_FOUND" };
  const posts = await listTagPage(tag.id, parseSort(rawSort), page, PAGE_SIZES.tag);
  return {
    ok: true,
    items: posts.map((post) => (
      <PostCard key={post.id} post={post} variant="lg" headingLevel="h2" />
    )),
    nextPage: page < pages ? page + 1 : null,
  };
}
