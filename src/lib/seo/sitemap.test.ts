import { describe, expect, it } from "vitest";
import {
  termEntries,
  chunkCount,
  postEntries,
  SITEMAP_CHUNK,
  sitemapIndexXml,
  staticAndCategoryEntries,
  urlsetXml,
} from "./sitemap";

const BASE = "https://towncrier.example";

describe("staticAndCategoryEntries", () => {
  it("lists home, privacy, terms and every category page with page 1 bare", () => {
    const locs = staticAndCategoryEntries(BASE, [
      { slug: "politics", publicCount: 25 },
      { slug: "empty", publicCount: 0 },
    ]).map((e) => e.loc);
    expect(locs).toEqual([
      `${BASE}/`,
      `${BASE}/privacy-policy`,
      `${BASE}/terms`,
      `${BASE}/category/politics`,
      `${BASE}/category/politics?page=2`,
      `${BASE}/category/politics?page=3`,
      `${BASE}/category/empty`,
    ]);
  });
});

describe("postEntries", () => {
  it("uses updated_at as lastModified", () => {
    const d = new Date("2026-07-02T09:00:00Z");
    expect(postEntries(BASE, [{ slug: "a", updatedAt: d }])).toEqual([
      { loc: `${BASE}/article/a`, lastModified: d },
    ]);
  });
});

describe("chunkCount (45,000 split)", () => {
  it("keeps one sitemap up to the limit, then splits", () => {
    expect(chunkCount(0)).toBe(0);
    expect(chunkCount(SITEMAP_CHUNK)).toBe(0);
    expect(chunkCount(SITEMAP_CHUNK + 1)).toBe(2);
    expect(chunkCount(SITEMAP_CHUNK * 3)).toBe(3);
  });
});

describe("XML", () => {
  it("escapes locations and emits lastmod", () => {
    const xml = urlsetXml([
      { loc: `${BASE}/category/x?page=2&a=<b>`, lastModified: new Date("2026-01-01T00:00:00Z") },
    ]);
    expect(xml).toContain("<loc>https://towncrier.example/category/x?page=2&amp;a=&lt;b&gt;</loc>");
    expect(xml).toContain("<lastmod>2026-01-01T00:00:00.000Z</lastmod>");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });

  it("builds a sitemap index", () => {
    expect(sitemapIndexXml([`${BASE}/sitemaps/0.xml`])).toContain("<sitemapindex");
  });
});

describe("termEntries (feature 002)", () => {
  it("lists non-empty terms with their pages and newest update", () => {
    const d = new Date("2026-12-01T00:00:00Z");
    expect(
      termEntries(
        BASE,
        "tag",
        [
          { slug: "housing", publicCount: 10, lastModified: d },
          { slug: "empty", publicCount: 0, lastModified: null },
        ],
        9,
      ),
    ).toEqual([
      { loc: `${BASE}/tag/housing`, lastModified: d },
      { loc: `${BASE}/tag/housing?page=2`, lastModified: d },
    ]);
  });
});
