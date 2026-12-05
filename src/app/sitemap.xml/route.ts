import { connection } from "next/server";
import { SITE } from "@/config/site";
import {
  chunkCount,
  postEntries,
  SITEMAP_CHUNK,
  sitemapIndexXml,
  staticAndCategoryEntries,
  termEntries,
  urlsetXml,
} from "@/lib/seo/sitemap";
import { listCategoryPageCounts } from "@/server/queries/categories";
import { listSitemapTerms } from "@/server/queries/taxonomy";
import { PAGE_SIZES } from "@/server/services/page-sizes";
import { getPublicPostCount, listSitemapPosts } from "@/server/queries/posts";

/**
 * /sitemap.xml (constitution §9.4, research.md R-18): one urlset up to 45,000 posts; above that,
 * a sitemap index of /sitemaps/static.xml and /sitemaps/{n}.xml. Rendered at request time from
 * cached data, so builds never need a database. Non-public content is never listed.
 */
/** Static, category, topic, tag and author entries (everything except articles). */
async function nonArticleEntries() {
  const [categories, terms] = await Promise.all([listCategoryPageCounts(), listSitemapTerms()]);
  return [
    ...staticAndCategoryEntries(SITE.url, categories),
    ...termEntries(SITE.url, "topic", terms.topics, PAGE_SIZES.topic),
    ...termEntries(SITE.url, "tag", terms.tags, PAGE_SIZES.tag),
    ...termEntries(SITE.url, "author", terms.authors, PAGE_SIZES.author),
  ];
}

export async function GET(): Promise<Response> {
  await connection();
  const [total, entries] = await Promise.all([getPublicPostCount(), nonArticleEntries()]);
  const chunks = chunkCount(total);
  const body =
    chunks === 0
      ? urlsetXml([...entries, ...postEntries(SITE.url, await listSitemapPosts(0, SITEMAP_CHUNK))])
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
