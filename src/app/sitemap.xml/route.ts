import { connection } from "next/server";
import { SITE } from "@/config/site";
import {
  chunkCount,
  postEntries,
  SITEMAP_CHUNK,
  sitemapIndexXml,
  staticAndCategoryEntries,
  urlsetXml,
} from "@/lib/seo/sitemap";
import { listCategoryPageCounts } from "@/server/queries/categories";
import { getPublicPostCount, listSitemapPosts } from "@/server/queries/posts";

/**
 * /sitemap.xml (constitution §9.4, research.md R-18): one urlset up to 45,000 posts; above that,
 * a sitemap index of /sitemaps/static.xml and /sitemaps/{n}.xml. Rendered at request time from
 * cached data, so builds never need a database. Non-public content is never listed.
 */
export async function GET(): Promise<Response> {
  await connection();
  const [total, categories] = await Promise.all([getPublicPostCount(), listCategoryPageCounts()]);
  const chunks = chunkCount(total);
  const body =
    chunks === 0
      ? urlsetXml([
          ...staticAndCategoryEntries(SITE.url, categories),
          ...postEntries(SITE.url, await listSitemapPosts(0, SITEMAP_CHUNK)),
        ])
      : sitemapIndexXml([
          `${SITE.url}/sitemaps/static.xml`,
          ...Array.from({ length: chunks }, (_, i) => `${SITE.url}/sitemaps/${i}.xml`),
        ]);
  return new Response(body, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=600",
    },
  });
}
