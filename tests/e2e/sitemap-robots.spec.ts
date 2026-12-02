import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

test.describe("US4 — sitemap and robots", () => {
  test("sitemap lists exactly the public URLs", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("xml");
    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");
    const paths = locs.map(
      (l) => new URL(l.replace(/&amp;/g, "&")).pathname + new URL(l.replace(/&amp;/g, "&")).search,
    );
    expect(paths).toEqual(
      expect.arrayContaining([
        "/",
        "/privacy-policy",
        "/category/politics",
        "/category/politics?page=2",
        `/article/${SEED.published}`,
      ]),
    );
    for (const hidden of [SEED.draft, SEED.future, SEED.archived])
      expect(paths).not.toContain(`/article/${hidden}`);
    expect(paths.some((p) => p.startsWith("/search") || p.startsWith("/api"))).toBe(false);
    expect(xml).toMatch(/<url><loc>[^<]+\/article\/[^<]+<\/loc><lastmod>\d{4}-\d\d-\d\dT/);
  });

  test("outside production, robots blocks everything and responses carry noindex", async ({
    request,
  }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const text = await robots.text();
    expect(text).toMatch(/User-Agent: \*/i);
    expect(text).toMatch(/Disallow: \/\s*$/m);
    const home = await request.get("/");
    expect(home.headers()["x-robots-tag"]).toBe("noindex");
  });
});
