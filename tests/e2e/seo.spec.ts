import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

/**
 * Constitution §12.4 journey 9 / Principle V: SEO must be present in the raw server HTML —
 * no JavaScript runs here at all.
 */
const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

async function rawHead(request: APIRequestContext, path: string) {
  const res = await request.get(path);
  expect(res.status(), path).toBe(200);
  const html = await res.text();
  const meta = (attr: "name" | "property", key: string) => {
    const m = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`).exec(html);
    return m ? decode(m[1] ?? "") : null;
  };
  return {
    html,
    title: decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? ""),
    description: meta("name", "description"),
    canonical: /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? null,
    ogType: meta("property", "og:type"),
    ogImage: meta("property", "og:image"),
    ogSection: meta("property", "article:section"),
    twitterCard: meta("name", "twitter:card"),
    jsonLdTypes: [
      ...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ].flatMap((m) => {
      const data = JSON.parse(m[1] ?? "null") as unknown;
      return (Array.isArray(data) ? data : [data]).map((d) => (d as { "@type": string })["@type"]);
    }),
  };
}

test.describe("US4 — SEO in raw server HTML (no JavaScript)", () => {
  test("homepage", async ({ request }) => {
    const h = await rawHead(request, "/");
    expect(h.title).toBe("Towncrier — News, Policy and Leadership");
    expect(h.canonical).toMatch(/^https?:\/\/[^/]+\/?$/); // site root
    expect(h.ogType).toBe("website");
    expect(h.ogImage).toMatch(/og-default\.png$/);
    expect(h.twitterCard).toBe("summary_large_image");
    expect(h.jsonLdTypes).toEqual(expect.arrayContaining(["WebSite", "Organization"]));
    expect(h.description?.length ?? 0).toBeLessThanOrEqual(160);
  });

  test("category pages 1 and 2", async ({ request }) => {
    let h = await rawHead(request, `/category/${SEED.bigCategory}`);
    expect(h.title).toBe("Politics | Towncrier");
    expect(h.canonical).toMatch(/\/category\/politics$/);
    expect(h.jsonLdTypes).toContain("BreadcrumbList");
    h = await rawHead(request, `/category/${SEED.bigCategory}?page=2`);
    expect(h.title).toBe("Politics — Page 2 | Towncrier");
    expect(h.canonical).toMatch(/\/category\/politics\?page=2$/);
  });

  test("article: title, description, canonical, OG article, X card, JSON-LD, body", async ({
    request,
  }) => {
    const h = await rawHead(request, `/article/${SEED.published}`);
    expect(h.title).toBe("Coalition Talks Resume as Deadline for New Cabinet Nears | Towncrier");
    expect(h.description?.length ?? 0).toBeGreaterThan(0);
    expect(h.description?.length ?? 0).toBeLessThanOrEqual(160);
    expect(h.canonical).toMatch(new RegExp(`/article/${SEED.published}$`));
    expect(h.ogType).toBe("article");
    expect(h.ogImage).toContain("w_1200,h_630");
    expect(h.ogSection).toBe("Politics");
    expect(h.twitterCard).toBe("summary_large_image");
    expect(h.jsonLdTypes).toEqual(expect.arrayContaining(["NewsArticle", "BreadcrumbList"]));
    expect(h.html).toMatch(/<h1[^>]*>Coalition Talks Resume/);
    expect(h.html).toMatch(/class="article-content[^"]*"[\s\S]*<p>[^<]{20,}/);
  });

  test("explicit ?page=1 permanently redirects", async ({ request }) => {
    const res = await request.get(`/category/${SEED.bigCategory}?page=1`, { maxRedirects: 0 });
    expect(res.status()).toBe(308);
  });
});
