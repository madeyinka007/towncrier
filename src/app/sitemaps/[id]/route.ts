import { connection } from "next/server";
import { SITE } from "@/config/site";
import {
  postEntries,
  SITEMAP_CHUNK,
  staticAndCategoryEntries,
  termEntries,
  urlsetXml,
} from "@/lib/seo/sitemap";
import { listCategoryPageCounts } from "@/server/queries/categories";
import { listSitemapTerms } from "@/server/queries/taxonomy";
import { PAGE_SIZES } from "@/server/services/page-sizes";
import { getPublicPostCount, listSitemapPosts } from "@/server/queries/posts";

/** Child sitemaps used only when public posts exceed 45,000 (research.md R-18). */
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  await connection();
  const { id } = await params;
  const xml = (body: string) =>
    new Response(body, {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=600",
      },
    });
  if (id === "static.xml") return xml(urlsetXml(await nonArticleEntries()));
  const match = /^(\d{1,4})\.xml$/.exec(id);
  if (!match) return new Response("Not found", { status: 404 });
  const index = Number(match[1]);
  const total = await getPublicPostCount();
  if (index * SITEMAP_CHUNK >= total) return new Response("Not found", { status: 404 });
  return xml(
    urlsetXml(postEntries(SITE.url, await listSitemapPosts(index * SITEMAP_CHUNK, SITEMAP_CHUNK))),
  );
}
