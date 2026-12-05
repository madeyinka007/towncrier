import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { posts, topics } from "@/server/db/schema";
import { findPublicPostsPage, findTopicKeyStories, inTopic } from "@/server/queries/posts";
import {
  findHotTopics,
  findRelatedTags,
  findTagBySlug,
  findTagsInTopic,
  findTopicBySlug,
  findTopicsForTag,
} from "@/server/queries/taxonomy";
import {
  closeTestPools,
  createPost,
  createTag,
  createTopic,
  daysAgo,
  daysFromNow,
  resetDb,
  seedFixtures,
} from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

/** Feature 002 listing queries (data-model.md § topics, § tags; research.md R-29). */
describe("topic pages (US4)", () => {
  async function topicFixture() {
    const f = await seedFixtures();
    const costs = await createTopic("Cost of Living", true);
    const housing = await createTag("Housing");
    const made = [];
    for (let i = 0; i < 4; i++) {
      made.push(
        await createPost({
          title: `Costs Story ${i}`,
          categoryId: f.business.id,
          authorId: f.author.id,
          topicIds: [costs.id],
          tagIds: i < 3 ? [housing.id, f.inflation.id] : [f.inflation.id],
          publishedAt: daysAgo(i + 1),
          viewCount: i * 10,
        }),
      );
    }
    // Not public: never counted or listed.
    await createPost({
      title: "Costs Draft",
      categoryId: f.business.id,
      authorId: f.author.id,
      topicIds: [costs.id],
      status: "draft",
      publishedAt: null,
    });
    await createPost({
      title: "Costs Future",
      categoryId: f.business.id,
      authorId: f.author.id,
      topicIds: [costs.id],
      publishedAt: daysFromNow(1),
    });
    return { f, costs, housing, made };
  }

  it("counts only public posts and reports the latest update", async () => {
    const { made } = await topicFixture();
    const topic = await findTopicBySlug("cost-of-living");
    expect(topic?.publicCount).toBe(4);
    const newestUpdate = Math.max(...made.map((p) => p.updatedAt.getTime()));
    expect(topic?.lastUpdated?.getTime()).toBe(newestUpdate);
    expect(await findTopicBySlug("unknown")).toBeNull();
  });

  it("treats a topic with no public posts as not found", async () => {
    await seedFixtures();
    await createTopic("Empty Topic");
    expect(await findTopicBySlug("empty-topic")).toBeNull();
  });

  it("uses the editor's key story only while it is public and in the topic", async () => {
    const { f, costs, made } = await topicFixture();
    const key = made[2]!;
    await db.update(topics).set({ keyPostId: key.id }).where(eq(topics.id, costs.id));
    const stories = await findTopicKeyStories(costs.id, key.id, 3);
    expect(stories.map((p) => p.id)).toEqual([key.id, made[0]!.id, made[1]!.id]);

    await db.update(posts).set({ status: "archived" }).where(eq(posts.id, key.id));
    expect((await findTopicKeyStories(costs.id, key.id, 3))[0]?.id).toBe(made[0]!.id);

    // A key story outside the topic falls back to the newest too.
    expect((await findTopicKeyStories(costs.id, f.published.id, 3))[0]?.id).toBe(made[0]!.id);
  });

  it("sorts the topic's stories newest, most read or oldest", async () => {
    const { costs, made } = await topicFixture();
    const ids = async (sort: "newest" | "most-read" | "oldest") =>
      (await findPublicPostsPage({ where: inTopic(costs.id), sort, page: 1, pageSize: 12 })).map(
        (p) => p.id,
      );
    expect(await ids("newest")).toEqual(made.map((p) => p.id));
    expect(await ids("oldest")).toEqual([...made].reverse().map((p) => p.id));
    expect(await ids("most-read")).toEqual([...made].reverse().map((p) => p.id));
  });

  it("lists the tags used in the topic, most used first", async () => {
    const { costs } = await topicFixture();
    const tags = await findTagsInTopic(costs.id);
    expect(tags.map((t) => [t.name, t.publicCount])).toEqual([
      ["Inflation", 4],
      ["Housing", 3],
    ]);
  });

  it("other hot topics are featured, non-empty and exclude the current topic", async () => {
    const { f, costs } = await topicFixture();
    await createPost({
      title: "Election Story",
      categoryId: f.politics.id,
      authorId: f.author.id,
      topicIds: [f.elections.id],
    });
    const others = await findHotTopics(3, costs.id);
    expect(others.map((t) => t.slug)).toEqual(["elections-2027"]);
  });
});

describe("tag pages (US5)", () => {
  it("reports the public count and latest date, and 404s tags with no public posts", async () => {
    const f = await seedFixtures();
    const housing = await createTag("Housing");
    const unused = await createTag("Unused");
    await createPost({
      title: "Housing A",
      categoryId: f.business.id,
      authorId: f.author.id,
      tagIds: [housing.id],
      publishedAt: daysAgo(3),
    });
    const newest = await createPost({
      title: "Housing B",
      categoryId: f.business.id,
      authorId: f.author.id,
      tagIds: [housing.id],
      publishedAt: daysAgo(1),
    });
    await createPost({
      title: "Housing Future",
      categoryId: f.business.id,
      authorId: f.author.id,
      tagIds: [housing.id, unused.id],
      publishedAt: daysFromNow(1),
    });
    const tag = await findTagBySlug("housing");
    expect(tag?.publicCount).toBe(2);
    expect(tag?.latestPublishedAt?.getTime()).toBe(newest.publishedAt?.getTime());
    expect(await findTagBySlug("unused")).toBeNull();
  });

  it("ranks related tags by co-occurrence, top 8, excluding itself, ties by name", async () => {
    const f = await seedFixtures();
    const housing = await createTag("Housing");
    const rent = await createTag("Rent");
    const zoning = await createTag("Zoning");
    const budget = await createTag("Budget");
    const add = (title: string, tagIds: string[]) =>
      createPost({ title, categoryId: f.business.id, authorId: f.author.id, tagIds });
    await add("R1", [housing.id, rent.id, zoning.id]);
    await add("R2", [housing.id, rent.id, budget.id]);
    await add("R3", [rent.id, budget.id]); // no Housing: never counted
    const related = await findRelatedTags(housing.id);
    expect(related.map((t) => [t.name, t.publicCount])).toEqual([
      ["Rent", 2],
      ["Budget", 1],
      ["Zoning", 1],
    ]);
    for (let i = 0; i < 9; i++) {
      const t = await createTag(`Extra ${i}`);
      await add(`E${i}`, [housing.id, t.id]);
    }
    expect(await findRelatedTags(housing.id)).toHaveLength(8);
  });

  it("lists the hot topics a tag appears in", async () => {
    const f = await seedFixtures();
    const costs = await createTopic("Cost of Living", true);
    await createPost({
      title: "Inflation in Costs",
      categoryId: f.business.id,
      authorId: f.author.id,
      tagIds: [f.inflation.id],
      topicIds: [costs.id],
    });
    expect((await findTopicsForTag(f.inflation.id)).map((t) => t.slug)).toEqual(["cost-of-living"]);
    expect(await findTopicsForTag(f.rates.id)).toEqual([]);
  });
});
