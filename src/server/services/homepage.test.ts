import { describe, expect, it, vi } from "vitest";
import type { PostSummary } from "@/server/queries/posts";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("@/server/queries/posts", () => ({}));
vi.mock("@/server/queries/settings", () => ({}));
vi.mock("@/server/queries/taxonomy", () => ({}));
vi.mock("@/server/db/schema", () => ({ posts: {} }));

const { assembleHomepage } = await import("./homepage");

const post = (id: string): PostSummary => ({
  id,
  slug: id,
  title: `Story ${id}`,
  excerpt: "",
  featuredImagePublicId: null,
  featuredImageAlt: null,
  publishedAt: new Date("2026-12-01T00:00:00Z"),
  updatedAt: new Date("2026-12-01T00:00:00Z"),
  wordCount: 100,
  commentCount: 0,
  viewCount: 0,
  likeCount: 0,
  categoryName: "Politics",
  categorySlug: "politics",
  authorName: "A",
  authorSlug: "a",
});
const many = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => post(`${prefix}${i}`));

describe("assembleHomepage (research.md R-31)", () => {
  it("never shows a story twice across the top grid and What's new", () => {
    const newest = many("n", 20);
    const featured = [post("n3"), post("f1"), post("n0"), post("f2")];
    const blocks = assembleHomepage({ newest, featured, trending: [] });
    const shown = [blocks.lead, ...blocks.sideCards, ...blocks.topList, ...blocks.whatsNew].map(
      (p) => p?.id,
    );
    expect(new Set(shown).size).toBe(shown.length);
    expect(blocks.lead?.id).toBe("n3");
    // Feature 003 (clarification Q2): only the lead is featured; the side cards are the newest.
    expect(blocks.sideCards.map((p) => p.id)).toEqual(["n0", "n1"]);
    expect(blocks.topList).toHaveLength(5);
    expect(blocks.whatsNew).toHaveLength(4);
    expect(blocks.pinnedIds).toHaveLength(12);
  });

  it("falls back to the newest story for the lead when nothing is featured", () => {
    const blocks = assembleHomepage({ newest: many("n", 3), featured: [], trending: [] });
    expect(blocks.lead?.id).toBe("n0");
    expect(blocks.sideCards.map((p) => p.id)).toEqual(["n1", "n2"]);
    expect(blocks.topList).toEqual([]);
  });

  it("leads with the newest featured story; other featured stories don't take the side cards (US5)", () => {
    const newest = many("n", 20);
    const featured = [post("f0"), post("f1"), post("f2")];
    const blocks = assembleHomepage({ newest, featured, trending: [] });
    expect(blocks.lead?.id).toBe("f0");
    expect(blocks.sideCards.map((p) => p.id)).toEqual(["n0", "n1"]);
    expect(blocks.topList.map((p) => p.id)).toEqual(["n2", "n3", "n4", "n5", "n6"]);
  });

  it("continues the trending ranking in Most read (positions 5–9), else falls back to 1–5", () => {
    const full = assembleHomepage({ newest: [], featured: [], trending: many("t", 9) });
    expect(full.trending.map((p) => p.id)).toEqual(["t0", "t1", "t2", "t3"]);
    expect(full.mostRead.map((p) => p.id)).toEqual(["t4", "t5", "t6", "t7", "t8"]);
    const short = assembleHomepage({ newest: [], featured: [], trending: many("t", 6) });
    expect(short.mostRead.map((p) => p.id)).toEqual(["t0", "t1", "t2", "t3", "t4"]);
  });

  it("returns empty blocks when there is no content", () => {
    const blocks = assembleHomepage({ newest: [], featured: [], trending: [] });
    expect(blocks.lead).toBeNull();
    expect(blocks.ticker).toEqual([]);
    expect(blocks.trending).toEqual([]);
    expect(blocks.mostRead).toEqual([]);
  });
});
