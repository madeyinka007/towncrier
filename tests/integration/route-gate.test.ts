import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { slugRedirects } from "@/server/db/schema";
import { gateArticle, gateCategory, resetRouteGate } from "@/server/services/route-gate";
import { closeTestPools, createPost, daysFromNow, resetDb, seedFixtures } from "./helpers";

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
