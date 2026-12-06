import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { posts, readerAccounts } from "@/server/db/schema";
import { isFollowing, listFollowingFeed, setFollow } from "@/server/queries/follows";
import { isSaved, listSaved, setSaved } from "@/server/queries/saved";
import {
  closeTestPools,
  createAuthor,
  createPost,
  createTopic,
  daysAgo,
  resetDb,
  seedFixtures,
} from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

async function reader() {
  const [row] = await db
    .insert(readerAccounts)
    .values({ email: `r-${Math.random()}@example.org`, displayName: "R" })
    .returning();
  return row!;
}

describe("saved articles (FR-027, US8 scenario 4)", () => {
  it("is idempotent, newest save first, and hides unpublished posts until restored", async () => {
    const f = await seedFixtures();
    const r = await reader();
    const other = await createPost({
      title: "Second Story",
      categoryId: f.politics.id,
      authorId: f.author.id,
    });
    await setSaved(r.id, f.published.id, true);
    await setSaved(r.id, f.published.id, true);
    await new Promise((res) => setTimeout(res, 5));
    await setSaved(r.id, other.id, true);
    expect((await listSaved(r.id, 1)).items.map((p) => p.id)).toEqual([other.id, f.published.id]);

    await db.update(posts).set({ status: "archived" }).where(eq(posts.id, other.id));
    expect((await listSaved(r.id, 1)).items.map((p) => p.id)).toEqual([f.published.id]);
    await db.update(posts).set({ status: "published" }).where(eq(posts.id, other.id));
    expect((await listSaved(r.id, 1)).total).toBe(2);

    await setSaved(r.id, f.published.id, false);
    expect(await isSaved(r.id, f.published.id)).toBe(false);
  });
});

describe("Following feed (FR-028)", () => {
  it("merges followed topics and authors, newest first, without duplicates", async () => {
    const f = await seedFixtures();
    const r = await reader();
    const costs = await createTopic("Cost of Living");
    const amara = await createAuthor({ name: "Amara Okafor", slug: "amara-okafor" });
    const both = await createPost({
      title: "By Amara In Costs",
      categoryId: f.politics.id,
      authorId: amara.id,
      topicIds: [costs.id],
      publishedAt: daysAgo(1),
    });
    const topicOnly = await createPost({
      title: "Costs By Jane",
      categoryId: f.business.id,
      authorId: f.author.id,
      topicIds: [costs.id],
      publishedAt: daysAgo(2),
    });
    const authorOnly = await createPost({
      title: "Amara Elsewhere",
      categoryId: f.politics.id,
      authorId: amara.id,
      publishedAt: daysAgo(3),
    });
    await createPost({ title: "Unrelated", categoryId: f.politics.id, authorId: f.author.id });

    await setFollow(r.id, { type: "topic", id: costs.id }, true);
    await setFollow(r.id, { type: "author", id: amara.id }, true);
    await setFollow(r.id, { type: "author", id: amara.id }, true);
    expect(await isFollowing(r.id, { type: "author", id: amara.id })).toBe(true);

    const feed = await listFollowingFeed(r.id, 1);
    expect(feed.items.map((p) => p.id)).toEqual([both.id, topicOnly.id, authorOnly.id]);
    expect(feed.total).toBe(3);

    await setFollow(r.id, { type: "topic", id: costs.id }, false);
    expect((await listFollowingFeed(r.id, 1)).items.map((p) => p.id)).toEqual([
      both.id,
      authorOnly.id,
    ]);
  });
});
