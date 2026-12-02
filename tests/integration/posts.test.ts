import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { slugRedirects } from "@/server/db/schema";
import { findPostNeighbors, findPublicPostBySlug, findRelatedPosts } from "@/server/queries/posts";
import { findRedirectTarget } from "@/server/queries/redirects";
import { findTagsForPost } from "@/server/queries/taxonomy";
import {
  closeTestPools,
  createPost,
  createTag,
  createTopic,
  daysAgo,
  resetDb,
  seedFixtures,
} from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

describe("public post visibility (constitution §7.2)", () => {
  it("returns a published post with its category and author", async () => {
    const f = await seedFixtures();
    const post = await findPublicPostBySlug(f.published.slug);
    expect(post).toMatchObject({
      title: f.published.title,
      categoryName: "Business",
      authorName: "Jane Doe",
    });
    expect(post?.bodyMarkdown).toContain("Body text");
  });

  it("hides drafts, archived posts and posts whose published_at is in the future", async () => {
    const f = await seedFixtures();
    expect(await findPublicPostBySlug(f.draft.slug)).toBeNull();
    expect(await findPublicPostBySlug(f.archived.slug)).toBeNull();
    expect(await findPublicPostBySlug(f.future.slug)).toBeNull();
    expect(await findPublicPostBySlug("does-not-exist")).toBeNull();
  });

  it("shows a post once its published_at passes", async () => {
    const f = await seedFixtures();
    const due = await createPost({
      title: "Was Scheduled Now Due",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: new Date(Date.now() - 1000),
    });
    expect(await findPublicPostBySlug(due.slug)).not.toBeNull();
  });
});

describe("prev/next (same category, public only)", () => {
  it("links to the adjacent public posts in the same category", async () => {
    const f = await seedFixtures();
    const older = await createPost({
      title: "Older Business",
      categoryId: f.business.id,
      authorId: f.author.id,
      publishedAt: daysAgo(5),
    });
    const newer = await createPost({
      title: "Newer Business",
      categoryId: f.business.id,
      authorId: f.author.id,
      publishedAt: daysAgo(1),
    });
    await createPost({
      title: "Other Category",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(1.5),
    });
    const { previous, next } = await findPostNeighbors({
      id: f.published.id,
      categoryId: f.business.id,
      publishedAt: f.published.publishedAt,
    });
    expect(previous?.id).toBe(older.id);
    expect(next?.id).toBe(newer.id);
  });
});

describe("related posts (constitution §8.7)", () => {
  it("ranks by shared tags+topics, then same category, then recency; max 4; excludes self", async () => {
    const f = await seedFixtures();
    const t1 = await createTag("Shared One");
    const t2 = await createTag("Shared Two");
    const topic = await createTopic("Shared Topic");
    const base = await createPost({
      title: "Base Story",
      categoryId: f.politics.id,
      authorId: f.author.id,
      tagIds: [t1.id, t2.id],
      topicIds: [topic.id],
    });
    const three = await createPost({
      title: "Three Shared",
      categoryId: f.business.id,
      authorId: f.author.id,
      tagIds: [t1.id, t2.id],
      topicIds: [topic.id],
      publishedAt: daysAgo(10),
    });
    const oneSameCat = await createPost({
      title: "One Shared Same Cat",
      categoryId: f.politics.id,
      authorId: f.author.id,
      tagIds: [t1.id],
      publishedAt: daysAgo(9),
    });
    const oneOtherCat = await createPost({
      title: "One Shared Other Cat",
      categoryId: f.business.id,
      authorId: f.author.id,
      tagIds: [t2.id],
      publishedAt: daysAgo(1),
    });
    const sameCatNewer = await createPost({
      title: "Same Cat Newer",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(2),
    });
    await createPost({
      title: "Same Cat Older",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(20),
    });
    await createPost({ title: "Unrelated", categoryId: f.business.id, authorId: f.author.id });
    await createPost({
      title: "Draft Shared",
      categoryId: f.politics.id,
      authorId: f.author.id,
      tagIds: [t1.id, t2.id],
      status: "draft",
      publishedAt: null,
    });

    const related = await findRelatedPosts({ id: base.id, categoryId: f.politics.id });
    expect(related.map((p) => p.id)).toEqual([
      three.id,
      oneSameCat.id,
      oneOtherCat.id,
      sameCatNewer.id,
    ]);
  });
});

describe("slug redirects and tags", () => {
  it("resolves a retired slug only when the target is public", async () => {
    const f = await seedFixtures();
    await db.insert(slugRedirects).values([
      { fromSlug: "old-bank-story", toPostId: f.published.id },
      { fromSlug: "old-draft-story", toPostId: f.draft.id },
    ]);
    expect(await findRedirectTarget("old-bank-story")).toBe(f.published.slug);
    expect(await findRedirectTarget("old-draft-story")).toBeNull();
  });

  it("lists a post's tags alphabetically", async () => {
    const f = await seedFixtures();
    expect((await findTagsForPost(f.published.id)).map((t) => t.name)).toEqual([
      "Inflation",
      "Interest Rates",
    ]);
  });
});
