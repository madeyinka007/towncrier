import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, newsArticleJsonLd, organizationJsonLd, websiteJsonLd } from "./jsonld";

describe("newsArticleJsonLd", () => {
  const ld = newsArticleJsonLd({
    title: "Central Bank Holds Rates Steady",
    description: "Rates unchanged.",
    path: "/article/central-bank-holds-rates-steady",
    imageUrl: "https://res.cloudinary.com/demo/image/upload/w_1200,h_630/x",
    publishedAt: "2026-07-02T09:00:00.000Z",
    updatedAt: "2026-07-03T10:00:00.000Z",
    authorName: "Jane Doe",
    authorPath: "/author/jane-doe",
    section: "Business",
    keywords: ["Inflation", "Interest Rates"],
  });

  it("has every property required by constitution §9.3", () => {
    expect(ld).toMatchObject({
      "@type": "NewsArticle",
      headline: "Central Bank Holds Rates Steady",
      datePublished: "2026-07-02T09:00:00.000Z",
      dateModified: "2026-07-03T10:00:00.000Z",
      articleSection: "Business",
      keywords: "Inflation, Interest Rates",
      mainEntityOfPage: { "@id": "http://localhost:3000/article/central-bank-holds-rates-steady" },
    });
    expect(ld.image).toEqual(["https://res.cloudinary.com/demo/image/upload/w_1200,h_630/x"]);
    expect(ld.author[0]).toMatchObject({ "@type": "Person", name: "Jane Doe" });
    expect(ld.author[0]?.url).toBe("http://localhost:3000/author/jane-doe");
    expect(ld.publisher).toMatchObject({ "@type": "Organization", name: "Towncrier" });
    expect(ld.publisher.logo.url).toMatch(/^http:\/\/localhost:3000\//);
  });
});

describe("breadcrumbJsonLd", () => {
  it("numbers items from 1 with absolute URLs", () => {
    const ld = breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Business", path: "/category/business" },
      { name: "Story", path: "/article/story" },
    ]);
    expect(ld.itemListElement.map((i) => [i.position, i.item])).toEqual([
      [1, "http://localhost:3000/"],
      [2, "http://localhost:3000/category/business"],
      [3, "http://localhost:3000/article/story"],
    ]);
  });
});

describe("website and organization", () => {
  it("advertises the search action", () => {
    expect(JSON.stringify(websiteJsonLd())).toContain("/search?q={search_term_string}");
    expect(organizationJsonLd()["@type"]).toBe("Organization");
  });
});

describe("feature 002 page types", () => {
  it("builds a CollectionPage for topic and tag pages", async () => {
    const { collectionPageJsonLd } = await import("./jsonld");
    const ld = collectionPageJsonLd({
      name: "Housing",
      description: "Stories",
      path: "/tag/housing",
    });
    expect(ld).toMatchObject({
      "@type": "CollectionPage",
      url: "http://localhost:3000/tag/housing",
    });
  });

  it("builds a ProfilePage with a Person main entity, omitting empty fields", async () => {
    const { profilePageJsonLd } = await import("./jsonld");
    const ld = profilePageJsonLd({
      name: "Amara Okafor",
      path: "/author/amara-okafor",
      role: "Political correspondent",
      bio: null,
      imageUrl: null,
    });
    expect(ld.mainEntity).toMatchObject({ "@type": "Person", jobTitle: "Political correspondent" });
    expect(ld.mainEntity).not.toHaveProperty("description");
    expect(ld.mainEntity).not.toHaveProperty("image");
  });
});
