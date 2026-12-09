import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const { db } = await import("@/server/db/client");
const { postViewEvents, siteSettings } = await import("@/server/db/schema");
const { findTrendingPosts } = await import("@/server/queries/posts");
const { getHomepage } = await import("@/server/services/homepage");
const { closeTestPools, createAuthor, createCategory, createPost, daysAgo, resetDb } =
  await import("./helpers");

/** Feature 003 US6 (Trending this week) and US7 (Picture News), quickstart Q-08. */
beforeEach(resetDb);
afterAll(closeTestPools);

const DAY = 86_400_000;
const isoDay = (daysBack: number) =>
  new Date(Date.now() - daysBack * DAY).toISOString().slice(0, 10);
const visitor = (n: number) => `4a1b2c3d-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function views(postId: string, count: number, daysBack = 1) {
  if (!count) return;
  await db.insert(postViewEvents).values(
    Array.from({ length: count }, (_, i) => ({
      postId,
      visitorId: visitor(i + 1),
      viewDate: isoDay(daysBack),
    })),
  );
}

describe("Trending this week (US6, FR-024)", () => {
  it("ranks by 7-day views, ties going to the newest, ignoring older views", async () => {
    const category = await createCategory();
    const author = await createAuthor();
    const base = { categoryId: category.id, authorId: author.id };
    const top = await createPost({ ...base, title: "Most Viewed", publishedAt: daysAgo(5) });
    const tieOld = await createPost({ ...base, title: "Tie Older", publishedAt: daysAgo(4) });
    const tieNew = await createPost({ ...base, title: "Tie Newer", publishedAt: daysAgo(2) });
    const stale = await createPost({ ...base, title: "Old Views Only", publishedAt: daysAgo(30) });
    await views(top.id, 5);
    await views(tieOld.id, 2);
    await views(tieNew.id, 2);
    await views(stale.id, 9, 10); // outside the 7-day window
    expect((await findTrendingPosts(10)).map((p) => p.title)).toEqual([
      "Most Viewed",
      "Tie Newer",
      "Tie Older",
    ]);
  });

  it("is empty when nothing was viewed in the last 7 days", async () => {
    const category = await createCategory();
    const author = await createAuthor();
    const post = await createPost({ categoryId: category.id, authorId: author.id });
    await views(post.id, 3, 8);
    expect(await findTrendingPosts(10)).toEqual([]);
    expect((await getHomepage(1)).trending).toEqual([]);
  });
});

describe("Picture News (US7, FR-025, FR-026)", () => {
  async function gallery(count: number) {
    const category = await createCategory({ name: "Gallery", slug: "gallery", inNav: false });
    const other = await createCategory({ name: "Politics", slug: "politics" });
    const author = await createAuthor();
    for (let i = 0; i < count; i += 1) {
      await createPost({
        title: `Picture ${String(i).padStart(2, "0")}`,
        categoryId: category.id,
        authorId: author.id,
        publishedAt: daysAgo(i + 1),
        isFeatured: i === 0,
      });
    }
    await createPost({ title: "Not A Picture", categoryId: other.id, authorId: author.id });
    return category;
  }

  async function setPictureNews(categoryId: string | null) {
    await db
      .insert(siteSettings)
      .values({ id: true, pictureNewsCategoryId: categoryId })
      .onConflictDoUpdate({ target: siteSettings.id, set: { pictureNewsCategoryId: categoryId } });
  }

  it("shows the 10 newest posts of its category, newest first", async () => {
    const category = await gallery(12);
    await setPictureNews(category.id);
    const home = await getHomepage(1);
    expect(home.pictureNews?.name).toBe("Gallery");
    expect(home.pictureNews?.posts.map((p) => p.title)).toEqual(
      Array.from({ length: 10 }, (_, i) => `Picture ${String(i).padStart(2, "0")}`),
    );
  });

  it("shows fewer when there are fewer, and is not de-duplicated against the lead", async () => {
    const category = await gallery(3);
    await setPictureNews(category.id);
    const home = await getHomepage(1);
    expect(home.pictureNews?.posts).toHaveLength(3);
    // "Picture 00" is featured and leads the homepage; it still appears in Picture News.
    expect(home.lead?.title).toBe("Picture 00");
    expect(home.pictureNews?.posts[0]?.title).toBe("Picture 00");
  });

  it("is hidden when the setting is unset or its category has no public posts", async () => {
    const category = await gallery(0);
    await setPictureNews(null);
    expect((await getHomepage(1)).pictureNews).toBeNull();
    await setPictureNews(category.id);
    expect((await getHomepage(1)).pictureNews).toBeNull();
  });
});
