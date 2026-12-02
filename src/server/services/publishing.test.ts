import { describe, expect, it } from "vitest";
import { buildTagText, countWords } from "@/lib/reading-time";
import { slugify } from "@/lib/slug";
import { missingForPublish, postFrontMatter } from "./publishing-schemas";

const valid = {
  title: "Central Bank Holds Rates Steady",
  excerpt: "Rates are unchanged.",
  category: "business",
  author: "jane-doe",
  featured_image: "towncrier/local/bank",
  featured_image_alt: "The central bank building",
  tags: ["Inflation"],
};

describe("postFrontMatter", () => {
  it("accepts a complete post and applies defaults", () => {
    const fm = postFrontMatter.parse(valid);
    expect(fm).toMatchObject({ featured: false, topics: [], tags: ["Inflation"] });
  });

  it("rejects an image without alt text", () => {
    const r = postFrontMatter.safeParse({ ...valid, featured_image_alt: undefined });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain("featured_image_alt");
  });

  it.each([
    ["title too long", { title: "x".repeat(111) }],
    ["excerpt too long", { excerpt: "x".repeat(201) }],
    ["bad slug", { slug: "Not A Slug" }],
    ["seo title too long", { seo_title: "x".repeat(61) }],
    ["seo description too long", { seo_description: "x".repeat(161) }],
    ["unknown key", { evil: "<script>" }],
    ["bad canonical", { canonical_url: "javascript:alert(1)" }],
  ])("rejects %s", (_label, patch) => {
    expect(postFrontMatter.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe("missingForPublish", () => {
  const ok = {
    title: "T",
    excerpt: "E",
    categoryId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b",
    authorId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0c",
    featuredImagePublicId: "img",
    featuredImageAlt: "alt",
    tagCount: 1,
  };

  it("is empty for a publishable post", () => {
    expect(missingForPublish(ok)).toEqual([]);
  });

  it("names every missing field", () => {
    expect(missingForPublish({ ...ok, featuredImageAlt: "  ", tagCount: 0, excerpt: "" })).toEqual([
      "excerpt",
      "featured_image_alt",
      "tags",
    ]);
    expect(missingForPublish({})).toEqual([
      "title",
      "excerpt",
      "category",
      "author",
      "featured_image",
      "featured_image_alt",
      "tags",
    ]);
  });
});

describe("derived fields", () => {
  it("derives the slug from the title", () => {
    expect(slugify(valid.title)).toBe("central-bank-holds-rates-steady");
  });

  it("computes word_count and tag_text", () => {
    expect(countWords("One two three. ![img](x.jpg)")).toBe(3);
    expect(buildTagText(["Inflation", "Rates"])).toBe("Inflation Rates");
  });
});
