import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { postLikes, posts } from "@/server/db/schema";
import { hasVisitorLiked } from "@/server/queries/likes";
import { NotFoundError } from "@/server/services/errors";
import { setLike } from "@/server/services/likes";
import { closeTestPools, resetDb, seedFixtures } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

const V1 = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a01";
const V2 = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a02";
const likeCount = async (id: string) =>
  (await db.select({ n: posts.likeCount }).from(posts).where(eq(posts.id, id)))[0]?.n;
const rows = async (id: string) =>
  (await db.select().from(postLikes).where(eq(postLikes.postId, id))).length;

describe("likes (constitution §8.3)", () => {
  it("like and unlike are idempotent and keep the counter consistent", async () => {
    const { published } = await seedFixtures();
    expect(await setLike(published.id, V1, true)).toEqual({ liked: true, likeCount: 1 });
    expect(await setLike(published.id, V1, true)).toEqual({ liked: true, likeCount: 1 });
    expect(await setLike(published.id, V2, true)).toEqual({ liked: true, likeCount: 2 });
    expect(await hasVisitorLiked(published.id, V1)).toBe(true);
    expect(await setLike(published.id, V1, false)).toEqual({ liked: false, likeCount: 1 });
    expect(await setLike(published.id, V1, false)).toEqual({ liked: false, likeCount: 1 });
    expect(await rows(published.id)).toBe(1);
    expect(await likeCount(published.id)).toBe(1);
  });

  it("concurrent likes from the same visitor produce exactly one row", async () => {
    const { published } = await seedFixtures();
    await Promise.all(Array.from({ length: 8 }, () => setLike(published.id, V1, true)));
    expect(await rows(published.id)).toBe(1);
    expect(await likeCount(published.id)).toBe(1);
  });

  it("refuses non-public posts", async () => {
    const { draft, future, archived } = await seedFixtures();
    for (const p of [draft, future, archived]) {
      await expect(setLike(p.id, V1, true)).rejects.toBeInstanceOf(NotFoundError);
    }
  });
});
