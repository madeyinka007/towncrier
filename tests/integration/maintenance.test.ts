import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import {
  comments,
  contentChanges,
  postLikes,
  posts,
  postViewEvents,
  rateLimits,
  tips,
} from "@/server/db/schema";
import { findCounterDrift, prune, reconcileCounters } from "@/server/queries/maintenance";
import { closeTestPools, resetDb, seedFixtures } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

const V = (n: number) => `3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a${String(n).padStart(2, "0")}`;

describe("counts:reconcile", () => {
  it("reports drift, fixes likes/comments exactly and only raises views", async () => {
    const { published } = await seedFixtures();
    await db.insert(postLikes).values([
      { postId: published.id, visitorId: V(1) },
      { postId: published.id, visitorId: V(2) },
    ]);
    await db.insert(comments).values({
      postId: published.id,
      authorName: "A",
      body: "ok",
      bodyHash: "h".repeat(64),
      status: "approved",
      ipHash: "i".repeat(64),
    });
    await db
      .insert(postViewEvents)
      .values({ postId: published.id, visitorId: V(1), viewDate: "2026-12-01" });
    await db
      .update(posts)
      .set({ likeCount: 9, commentCount: 0, viewCount: 500 })
      .where(eq(posts.id, published.id));

    const drift = await findCounterDrift();
    expect(drift.map((d) => `${d.field}:${d.stored}->${d.actual}`).sort()).toEqual([
      "comment_count:0->1",
      "like_count:9->2",
    ]);
    expect(await reconcileCounters()).toBe(1);
    const [row] = await db.select().from(posts).where(eq(posts.id, published.id));
    expect(row).toMatchObject({ likeCount: 2, commentCount: 1, viewCount: 500 });
    expect(await findCounterDrift()).toEqual([]);
  });
});

describe("prune", () => {
  it("removes rate-limit windows older than a day and view events older than 90 days", async () => {
    const { published } = await seedFixtures();
    const now = new Date("2026-12-02T12:00:00Z");
    await db.insert(rateLimits).values([
      { key: "a", windowStart: new Date("2026-11-30T00:00:00Z"), count: 1 },
      { key: "b", windowStart: new Date("2026-12-02T11:59:00Z"), count: 1 },
    ]);
    await db.insert(postViewEvents).values([
      { postId: published.id, visitorId: V(1), viewDate: "2026-08-01" },
      { postId: published.id, visitorId: V(2), viewDate: "2026-11-30" },
    ]);
    expect(await prune(now)).toEqual({
      rateLimits: 1,
      viewEvents: 1,
      tips: 0,
      signInTokens: 0,
      sessions: 0,
      changes: 0,
    });
    expect(await db.select().from(postViewEvents)).toHaveLength(1);
  });

  it("deletes change-log rows older than 180 days (feature 003 data-model.md § content_changes)", async () => {
    const now = new Date("2026-12-09T12:00:00Z");
    const row = (createdAt: Date) => ({
      source: "manage" as const,
      entity: "post" as const,
      entityId: "00000000-0000-4000-8000-000000000000",
      action: "update" as const,
      summary: "title changed",
      ipHash: "i".repeat(64),
      createdAt,
    });
    await db.insert(contentChanges).values([
      row(new Date("2026-06-01T12:00:00Z")), // 191 days
      row(new Date("2026-06-20T12:00:00Z")), // 172 days
    ]);
    expect((await prune(now)).changes).toBe(1);
    expect(await db.select().from(contentChanges)).toHaveLength(1);
  });

  it("deletes tips older than the retention period (constitution §8.9)", async () => {
    const now = new Date("2026-12-02T12:00:00Z");
    const tip = (createdAt: Date) => ({
      message: "A tip about the council budget.",
      source: "/category/politics",
      ipHash: "i".repeat(64),
      messageHash: "m".repeat(64),
      createdAt,
    });
    await db
      .insert(tips)
      .values([tip(new Date("2025-11-01T00:00:00Z")), tip(new Date("2026-11-01T00:00:00Z"))]);
    expect((await prune(now, 365)).tips).toBe(1);
    expect(await db.select().from(tips)).toHaveLength(1);
    expect((await prune(now, 30)).tips).toBe(1);
    expect(await db.select().from(tips)).toHaveLength(0);
  });
});
