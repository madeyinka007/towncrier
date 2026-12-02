import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { postViewEvents } from "@/server/db/schema";
import { utcDay } from "@/lib/dates";
import {
  countPostsByCategory,
  findFeaturedPosts,
  findLatestByCategories,
  findLatestPosts,
  findPostsByCategory,
  findTrendingPosts,
  PAGE_SIZE,
} from "@/server/queries/posts";
import { findCategoryBySlug, findNavCategories } from "@/server/queries/categories";
import { findFeaturedTopics } from "@/server/queries/taxonomy";
import { closeTestPools, createPost, daysAgo, resetDb, seedFixtures } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

async function addViews(postId: string, count: number, daysBack = 0) {
  const day = utcDay(daysAgo(daysBack));
  await db.insert(postViewEvents).values(
    Array.from({ length: count }, () => ({
      postId,
      visitorId: crypto.randomUUID(),
      viewDate: day,
    })),
  );
}

describe("homepage listings", () => {
  it("featured returns only public featured posts, newest first", async () => {
    const f = await seedFixtures();
    const a = await createPost({
      title: "Featured Old",
      categoryId: f.business.id,
      authorId: f.author.id,
      isFeatured: true,
      publishedAt: daysAgo(3),
    });
    const b = await createPost({
      title: "Featured New",
      categoryId: f.business.id,
      authorId: f.author.id,
      isFeatured: true,
      publishedAt: daysAgo(1),
    });
    await createPost({
      title: "Featured Draft",
      categoryId: f.business.id,
      authorId: f.author.id,
      isFeatured: true,
      status: "draft",
      publishedAt: null,
    });
    expect((await findFeaturedPosts(5)).map((p) => p.id)).toEqual([b.id, a.id]);
  });

  it("latest excludes given ids and never includes non-public posts", async () => {
    const f = await seedFixtures();
    const newer = await createPost({
      title: "Newest Story",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(0.1),
    });
    const latest = await findLatestPosts(10, [newer.id]);
    expect(latest.map((p) => p.id)).toEqual([f.published.id]);
  });

  it("returns at most N newest public posts per category in one query", async () => {
    const f = await seedFixtures();
    for (let i = 0; i < 6; i++) {
      await createPost({
        title: `Pol ${i}`,
        categoryId: f.politics.id,
        authorId: f.author.id,
        publishedAt: daysAgo(i + 1),
      });
    }
    const byCat = await findLatestByCategories([f.politics.id, f.business.id, f.hidden.id], 4);
    expect(byCat.get(f.politics.id)?.map((p) => p.title)).toEqual([
      "Pol 0",
      "Pol 1",
      "Pol 2",
      "Pol 3",
    ]);
    expect(byCat.get(f.business.id)?.map((p) => p.id)).toEqual([f.published.id]);
    expect(byCat.get(f.hidden.id)).toEqual([]);
  });

  it("trending ranks by views in the last 7 days, public posts only", async () => {
    const f = await seedFixtures();
    const hot = await createPost({
      title: "Hot Story",
      categoryId: f.politics.id,
      authorId: f.author.id,
    });
    const warm = await createPost({
      title: "Warm Story",
      categoryId: f.politics.id,
      authorId: f.author.id,
    });
    const old = await createPost({
      title: "Old Viral",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(30),
    });
    await addViews(hot.id, 5);
    await addViews(warm.id, 2, 3);
    await addViews(old.id, 50, 10); // outside the 7-day window
    await addViews(f.draft.id, 99); // not public
    expect((await findTrendingPosts(5)).map((p) => p.id)).toEqual([hot.id, warm.id]);
  });

  it("featured topics and navigation come from the database", async () => {
    await seedFixtures();
    expect((await findFeaturedTopics()).map((t) => t.name)).toEqual(["Elections 2027"]);
    expect((await findNavCategories()).map((c) => c.name)).toEqual(["Politics", "Business"]);
    expect((await findCategoryBySlug("hidden"))?.name).toBe("Hidden");
    expect(await findCategoryBySlug("nope")).toBeNull();
  });
});

describe("category pages", () => {
  it("pages 12 at a time, newest first, with an accurate public count", async () => {
    const f = await seedFixtures();
    for (let i = 0; i < 29; i++) {
      await createPost({
        title: `Biz ${String(i).padStart(2, "0")}`,
        categoryId: f.business.id,
        authorId: f.author.id,
        publishedAt: daysAgo(i + 0.5),
      });
    }
    expect(await countPostsByCategory(f.business.id)).toBe(30);
    const p1 = await findPostsByCategory(f.business.id, 1);
    const p3 = await findPostsByCategory(f.business.id, 3);
    expect(p1).toHaveLength(PAGE_SIZE);
    expect(p1[0]?.title).toBe("Biz 00");
    expect(p3).toHaveLength(6);
    expect(new Set([...p1, ...p3].map((p) => p.id)).size).toBe(18);
  });
});
