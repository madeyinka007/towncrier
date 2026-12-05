/**
 * Pure sitemap builders (constitution §9.4, research.md R-18). XML is assembled here so the
 * request-time route handlers stay thin and the split logic is unit-testable.
 */
export const SITEMAP_CHUNK = 45_000;
export const CATEGORY_PAGE_SIZE = 12;

export interface SitemapEntry {
  loc: string;
  lastModified?: Date;
}

export interface CategoryCount {
  slug: string;
  publicCount: number;
}

export interface PostRef {
  slug: string;
  updatedAt: Date;
}

/** Static pages and every category page (page 1 bare, pages 2..N with ?page=). */
export function staticAndCategoryEntries(
  base: string,
  categories: CategoryCount[],
): SitemapEntry[] {
  const entries: SitemapEntry[] = [
    { loc: `${base}/` },
    { loc: `${base}/privacy-policy` },
    { loc: `${base}/terms` },
  ];
  for (const c of categories) {
    entries.push({ loc: `${base}/category/${c.slug}` });
    const pages = Math.max(1, Math.ceil(c.publicCount / CATEGORY_PAGE_SIZE));
    for (let p = 2; p <= pages; p++) entries.push({ loc: `${base}/category/${c.slug}?page=${p}` });
  }
  return entries;
}

export interface TermRef {
  slug: string;
  publicCount: number;
  lastModified: Date | null;
}

/**
 * Topic, tag or author pages (feature 002 FR-023, constitution §9.4): every term with at least one
 * public post, page 1 bare and pages 2..N with ?page=, newest order only. `lastModified` is the
 * newest `updated_at` among the term's public posts.
 */
export function termEntries(
  base: string,
  section: "topic" | "tag" | "author",
  terms: TermRef[],
  pageSize: number,
): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  for (const t of terms) {
    if (t.publicCount < 1) continue;
    const lastModified = t.lastModified ?? undefined;
    entries.push({ loc: `${base}/${section}/${t.slug}`, lastModified });
    const pages = Math.ceil(t.publicCount / pageSize);
    for (let p = 2; p <= pages; p++) {
      entries.push({ loc: `${base}/${section}/${t.slug}?page=${p}`, lastModified });
    }
  }
  return entries;
}

export function postEntries(base: string, posts: PostRef[]): SitemapEntry[] {
  return posts.map((p) => ({ loc: `${base}/article/${p.slug}`, lastModified: p.updatedAt }));
}

/** Number of post chunks; 0 means everything fits in the single /sitemap.xml. */
export function chunkCount(totalPosts: number): number {
  return totalPosts > SITEMAP_CHUNK ? Math.ceil(totalPosts / SITEMAP_CHUNK) : 0;
}

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function urlsetXml(entries: SitemapEntry[]): string {
  const urls = entries
    .map(
      (e) =>
        `<url><loc>${escapeXml(e.loc)}</loc>${e.lastModified ? `<lastmod>${e.lastModified.toISOString()}</lastmod>` : ""}</url>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

export function sitemapIndexXml(locs: string[]): string {
  const items = locs.map((loc) => `<sitemap><loc>${escapeXml(loc)}</loc></sitemap>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}</sitemapindex>\n`;
}
