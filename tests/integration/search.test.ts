import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { searchPosts } from "@/server/queries/search";
import { runSearch } from "@/server/services/search";
import {
  closeTestPools,
  createPost,
  createTopic,
  daysAgo,
  daysFromNow,
  resetDb,
  seedFixtures,
} from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

describe("search ranking (constitution §8.1)", () => {
  it("ranks title matches above body-only matches, then by recency", async () => {
    const f = await seedFixtures();
    const bodyOnly = await createPost({
      title: "Harbour Plan Update",
      bodyMarkdown: "The ferry timetable changes next week.",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(0.5),
    });
    const titleOld = await createPost({
      title: "Ferry Fares Rise Again",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(5),
    });
    const titleNew = await createPost({
      title: "Ferry Fares Frozen",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysAgo(1),
    });
    const { results, total } = await searchPosts({ q: "ferry", page: 1 });
    expect(total).toBe(3);
    expect(results.map((r) => r.id).slice(-1)).toEqual([bodyOnly.id]);
    expect(
      results
        .slice(0, 2)
        .map((r) => r.id)
        .sort(),
    ).toEqual([titleOld.id, titleNew.id].sort());
  });

  it("weights tag names (B) so a tag match is found", async () => {
    const f = await seedFixtures();
    const { results } = await searchPosts({ q: "inflation", page: 1 });
    expect(results.map((r) => r.id)).toContain(f.published.id);
  });

  it("never returns drafts, future-dated or archived posts", async () => {
    const f = await seedFixtures();
    await createPost({
      title: "Secret Zeppelin Draft",
      categoryId: f.politics.id,
      authorId: f.author.id,
      status: "draft",
      publishedAt: null,
    });
    await createPost({
      title: "Secret Zeppelin Future",
      categoryId: f.politics.id,
      authorId: f.author.id,
      publishedAt: daysFromNow(1),
    });
    await createPost({
      title: "Secret Zeppelin Archived",
      categoryId: f.politics.id,
      authorId: f.author.id,
      status: "archived",
    });
    expect((await searchPosts({ q: "zeppelin", page: 1 })).total).toBe(0);
  });

  it("filters by tag and by topic, newest first", async () => {
    const f = await seedFixtures();
    const topic = await createTopic("Port Strike");
    const a = await createPost({
      title: "Dockers Walk Out",
      categoryId: f.politics.id,
      authorId: f.author.id,
      topicIds: [topic.id],
      publishedAt: daysAgo(3),
    });
    const b = await createPost({
      title: "Talks Resume at Port",
      categoryId: f.business.id,
      authorId: f.author.id,
      topicIds: [topic.id],
      publishedAt: daysAgo(1),
    });
    expect(
      (await searchPosts({ topicSlug: "port-strike", page: 1 })).results.map((r) => r.id),
    ).toEqual([b.id, a.id]);
    expect((await searchPosts({ tagSlug: "inflation", page: 1 })).results.map((r) => r.id)).toEqual(
      [f.published.id],
    );
  });

  it("pages 12 results at a time", async () => {
    const f = await seedFixtures();
    for (let i = 0; i < 14; i++) {
      await createPost({
        title: `Budget Note ${i}`,
        categoryId: f.politics.id,
        authorId: f.author.id,
        publishedAt: daysAgo(i + 1),
      });
    }
    const p1 = await searchPosts({ q: "budget", page: 1 });
    const p2 = await searchPosts({ q: "budget", page: 2 });
    expect(p1.total).toBe(14);
    expect(p1.results).toHaveLength(12);
    expect(p2.results).toHaveLength(2);
  });

  it("treats hostile input as plain search text", async () => {
    await seedFixtures();
    const r = await searchPosts({ q: "'); DROP TABLE posts; --", page: 1 });
    expect(r.total).toBe(0);
    expect((await searchPosts({ q: "central bank", page: 1 })).total).toBe(1);
  });
});

describe("runSearch service", () => {
  it("returns empty without input, rate-limits per ip hash after 30 per minute", async () => {
    await seedFixtures();
    expect((await runSearch({}, "ip-x")).kind).toBe("empty");
    for (let i = 0; i < 30; i++)
      expect((await runSearch({ q: "bank" }, "ip-x")).kind).toBe("results");
    expect((await runSearch({ q: "bank" }, "ip-x")).kind).toBe("rate-limited");
    expect((await runSearch({ q: "bank" }, "ip-y")).kind).toBe("results");
  });

  it("builds tag and topic headings from names", async () => {
    await seedFixtures();
    const out = await runSearch({ tag: "interest-rates" }, "ip-z");
    expect(out.kind === "results" && out.heading).toBe("Articles tagged Interest Rates");
  });

  it("limits results to one category for the category page search (feature 002)", async () => {
    const f = await seedFixtures();
    const inPolitics = await createPost({
      title: "Harbour Ferry Vote in Parliament",
      categoryId: f.politics.id,
      authorId: f.author.id,
    });
    await createPost({
      title: "Harbour Ferry Shares Rise",
      categoryId: f.business.id,
      authorId: f.author.id,
    });
    const scoped = await searchPosts({ q: "harbour ferry", categorySlug: "politics", page: 1 });
    expect(scoped.results.map((r) => r.id)).toEqual([inPolitics.id]);
    expect((await searchPosts({ q: "harbour ferry", page: 1 })).total).toBe(2);
  });
});
