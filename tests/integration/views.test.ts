import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { posts, postViewEvents } from "@/server/db/schema";
import { recordView } from "@/server/services/views";
import { closeTestPools, resetDb, seedFixtures } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

const V1 = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a01";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15";
const viewCount = async (id: string) =>
  (await db.select({ n: posts.viewCount }).from(posts).where(eq(posts.id, id)))[0]?.n;

describe("views (constitution §8.4)", () => {
  it("counts one view per visitor per UTC day; the counter moves only on insert", async () => {
    const { published } = await seedFixtures();
    const day1 = new Date("2026-12-01T10:00:00Z");
    expect(await recordView(published.id, V1, UA, day1)).toBe(true);
    expect(await recordView(published.id, V1, UA, new Date("2026-12-01T23:59:00Z"))).toBe(false);
    expect(await viewCount(published.id)).toBe(1);
    expect(await recordView(published.id, V1, UA, new Date("2026-12-02T00:01:00Z"))).toBe(true);
    expect(await viewCount(published.id)).toBe(2);
  });

  it("concurrent beacons for the same visitor and day count once", async () => {
    const { published } = await seedFixtures();
    const day = new Date("2026-12-01T10:00:00Z");
    await Promise.all(Array.from({ length: 6 }, () => recordView(published.id, V1, UA, day)));
    expect(await viewCount(published.id)).toBe(1);
    expect((await db.select().from(postViewEvents)).length).toBe(1);
  });

  it("ignores bots, missing visitor ids and non-public posts", async () => {
    const { published, draft, future, archived } = await seedFixtures();
    expect(
      await recordView(published.id, V1, "Googlebot/2.1 (+http://www.google.com/bot.html)"),
    ).toBe(false);
    expect(await recordView(published.id, null, UA)).toBe(false);
    expect(await recordView(published.id, V1, null)).toBe(false);
    for (const p of [draft, future, archived]) expect(await recordView(p.id, V1, UA)).toBe(false);
    expect(await viewCount(published.id)).toBe(0);
  });
});
