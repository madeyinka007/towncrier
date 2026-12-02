import { connection } from "next/server";
import { SITE } from "@/config/site";
import { postEntries, SITEMAP_CHUNK, staticAndCategoryEntries, urlsetXml } from "@/lib/seo/sitemap";
import { listCategoryPageCounts } from "@/server/queries/categories";
import { getPublicPostCount, listSitemapPosts } from "@/server/queries/posts";

/** Child sitemaps used only when public posts exceed 45,000 (research.md R-18). */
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
  if (id === "static.xml")
    return xml(urlsetXml(staticAndCategoryEntries(SITE.url, await listCategoryPageCounts())));
  const match = /^(\d{1,4})\.xml$/.exec(id);
  if (!match) return new Response("Not found", { status: 404 });
  const index = Number(match[1]);
  const total = await getPublicPostCount();
  if (index * SITEMAP_CHUNK >= total) return new Response("Not found", { status: 404 });
  return xml(
    urlsetXml(postEntries(SITE.url, await listSitemapPosts(index * SITEMAP_CHUNK, SITEMAP_CHUNK))),
  );
}
