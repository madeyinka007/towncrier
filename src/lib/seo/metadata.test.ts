import { describe, expect, it } from "vitest";
import { absoluteUrl, buildPageMetadata, firstNonEmpty, truncateDescription } from "./metadata";

describe("truncateDescription", () => {
  it("keeps short text and collapses whitespace", () => {
    expect(truncateDescription("  Short   text ")).toBe("Short text");
  });

  it("cuts at a word boundary within 160 characters", () => {
    const out = truncateDescription("word ".repeat(60));
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("absoluteUrl", () => {
  it("prefixes the site origin and leaves absolute URLs alone", () => {
    expect(absoluteUrl("/article/x")).toBe("http://localhost:3000/article/x");
    expect(absoluteUrl("https://other.test/a")).toBe("https://other.test/a");
  });
});

describe("firstNonEmpty", () => {
  it("returns the first non-blank value", () => {
    expect(firstNonEmpty(null, "  ", "seo", "title")).toBe("seo");
    expect(firstNonEmpty(undefined)).toBe("");
  });
});

describe("buildPageMetadata", () => {
  it("emits canonical, OG article fields and a large X card", () => {
    const meta = buildPageMetadata({
      title: "Central Bank Holds Rates",
      description: "Desc",
      path: "/article/central-bank",
      imagePublicId: "towncrier/x",
      type: "article",
      article: {
        publishedTime: "2026-07-02T00:00:00Z",
        modifiedTime: "2026-07-03T00:00:00Z",
        section: "Business",
        tags: ["Inflation"],
        authors: ["Jane Doe"],
      },
    });
    expect(meta.alternates?.canonical).toBe("http://localhost:3000/article/central-bank");
    expect(meta.openGraph).toMatchObject({
      type: "article",
      section: "Business",
      tags: ["Inflation"],
    });
    expect(JSON.stringify(meta.openGraph)).toContain("w_1200,h_630");
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("falls back to the site default 1200x630 image", () => {
    const meta = buildPageMetadata({ title: "Home", description: "d", path: "/" });
    expect(JSON.stringify(meta.openGraph)).toContain("http://localhost:3000/brand/og-default.png");
  });

  it("marks noindex pages as noindex, follow", () => {
    expect(
      buildPageMetadata({ title: "Search", description: "d", path: "/search", noindex: true })
        .robots,
    ).toEqual({ index: false, follow: true });
  });
});
