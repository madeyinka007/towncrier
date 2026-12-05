import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { slugRedirects } from "@/server/db/schema";
import {
  gateArticle,
  gateAuthor,
  gateCategory,
  gateHome,
  gateTag,
  gateTopic,
  resetRouteGate,
} from "@/server/services/route-gate";
import {
  closeTestPools,
  createAuthor,
  createPost,
  createTag,
  createTopic,
  daysFromNow,
  resetDb,
  seedFixtures,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
  resetRouteGate();
});
afterAll(closeTestPools);

describe("article gate", () => {
  it("passes public posts, 404s drafts/future/unknown/invalid, 410s archived", async () => {
    const f = await seedFixtures();
    expect(await gateArticle(f.published.slug)).toEqual({ kind: "pass" });
    expect(await gateArticle(f.draft.slug)).toEqual({ kind: "not-found" });
    expect(await gateArticle(f.future.slug)).toEqual({ kind: "not-found" });
    expect(await gateArticle(f.archived.slug)).toEqual({ kind: "gone" });
    expect(await gateArticle("never-existed")).toEqual({ kind: "not-found" });
    expect(await gateArticle("BAD_slug")).toEqual({ kind: "not-found" });
  });

  it("makes a future-dated post public once its time passes, without a refresh", async () => {
    const f = await seedFixtures();
    const later = (f.future.publishedAt as Date).getTime() + 1000;
    expect(await gateArticle(f.future.slug, later)).toEqual({ kind: "pass" });
  });

  it("permanently redirects a retired slug to a public target only", async () => {
    const f = await seedFixtures();
    await db.insert(slugRedirects).values([
      { fromSlug: "old-bank-story", toPostId: f.published.id },
      { fromSlug: "old-draft-story", toPostId: f.draft.id },
    ]);
    resetRouteGate();
    expect(await gateArticle("old-bank-story")).toEqual({
      kind: "redirect",
      location: `/article/${f.published.slug}`,
    });
    expect(await gateArticle("old-draft-story")).toEqual({ kind: "not-found" });
  });
});

describe("category gate", () => {
  it("404s unknown categories and out-of-range or malformed pages; 308s ?page=1", async () => {
    const f = await seedFixtures();
    for (let i = 0; i < 13; i++) {
      await createPost({
        title: `Biz Story ${i}`,
        categoryId: f.business.id,
        authorId: f.author.id,
      });
    }
    await createPost({
      title: "Future Biz",
      categoryId: f.business.id,
      authorId: f.author.id,
      publishedAt: daysFromNow(2),
    });
    resetRouteGate();
    expect(await gateCategory("business", null)).toEqual({ kind: "pass" });
    expect(await gateCategory("business", "2")).toEqual({ kind: "pass" }); // 14 public → 2 pages
    expect(await gateCategory("business", "3")).toEqual({ kind: "not-found" });
    expect(await gateCategory("business", "1")).toEqual({
      kind: "redirect",
      location: "/category/business",
    });
    expect(await gateCategory("business", "abc")).toEqual({ kind: "not-found" });
    expect(await gateCategory("business", "0")).toEqual({ kind: "not-found" });
    expect(await gateCategory("nope", null)).toEqual({ kind: "not-found" });
    expect(await gateCategory("hidden", null)).toEqual({ kind: "pass" }); // empty category: page 1 exists
  });
});

describe("topic, tag and author gates (feature 002, research.md R-29)", () => {
  it("passes non-empty terms, 404s unknown, empty and out-of-range, 308s ?page=1", async () => {
    const f = await seedFixtures();
    const housing = await createTag("Housing");
    const emptyTag = await createTag("Unused");
    const costs = await createTopic("Cost of Living");
    await createTopic("Empty Topic");
    const quiet = await createAuthor({ name: "Quiet Writer", slug: "quiet-writer" });
    for (let i = 0; i < 13; i++) {
      await createPost({
        title: `Housing Story ${i}`,
        categoryId: f.business.id,
        authorId: f.author.id,
        tagIds: [housing.id],
        topicIds: [costs.id],
      });
    }
    // A future-dated post never counts towards public pages.
    await createPost({
      title: "Future Housing",
      categoryId: f.business.id,
      authorId: quiet.id,
      tagIds: [emptyTag.id],
      publishedAt: daysFromNow(2),
    });
    resetRouteGate();

    // Topic: 13 public posts at 12 per page → 2 pages.
    expect(await gateTopic("cost-of-living", null)).toEqual({ kind: "pass" });
    expect(await gateTopic("cost-of-living", "2")).toEqual({ kind: "pass" });
    expect(await gateTopic("cost-of-living", "3")).toEqual({ kind: "not-found" });
    expect(await gateTopic("cost-of-living", "1")).toEqual({
      kind: "redirect",
      location: "/topic/cost-of-living",
    });
    expect(await gateTopic("empty-topic", null)).toEqual({ kind: "not-found" });
    expect(await gateTopic("unknown", null)).toEqual({ kind: "not-found" });

    // Tag: 13 public posts at 9 per page → 2 pages; a tag with only future posts is empty.
    expect(await gateTag("housing", "2")).toEqual({ kind: "pass" });
    expect(await gateTag("housing", "3")).toEqual({ kind: "not-found" });
    expect(await gateTag("unused", null)).toEqual({ kind: "not-found" });
    expect(await gateTag("Bad_Slug", null)).toEqual({ kind: "not-found" });

    // Author: 14 public posts (13 + the seed's published one) → 2 pages; quiet has none public.
    expect(await gateAuthor("jane-doe", "2")).toEqual({ kind: "pass" });
    expect(await gateAuthor("jane-doe", "3")).toEqual({ kind: "not-found" });
    expect(await gateAuthor("quiet-writer", null)).toEqual({ kind: "not-found" });
    expect(await gateAuthor("jane-doe", "x")).toEqual({ kind: "not-found" });
  });

  it("gates homepage Latest news pages beyond the pinned stories", async () => {
    const f = await seedFixtures();
    for (let i = 0; i < 18; i++) {
      await createPost({
        title: `Home Story ${i}`,
        categoryId: f.politics.id,
        authorId: f.author.id,
      });
    }
    resetRouteGate();
    // 19 public posts − 12 pinned (top grid + What's new) = 7 listed at 6 per page → 2 pages.
    expect(await gateHome(null)).toEqual({ kind: "pass" });
    expect(await gateHome("2")).toEqual({ kind: "pass" });
    expect(await gateHome("3")).toEqual({ kind: "not-found" });
    expect(await gateHome("1")).toEqual({ kind: "redirect", location: "/" });
    expect(await gateHome("abc")).toEqual({ kind: "not-found" });
  });
});
