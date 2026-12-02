import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { comments, posts } from "@/server/db/schema";
import { signTimestamp } from "@/lib/form-signature";
import { COMMENTS_PAGE_SIZE, findApprovedComments } from "@/server/queries/comments";
import { NotFoundError, RateLimitedError, ValidationError } from "@/server/services/errors";
import { commentInput, moderate, submit } from "@/server/services/comments";
import { assertWithinLimit } from "@/server/services/rate-limit";
import { closeTestPools, resetDb, seedFixtures } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

const SECRET = process.env.FORM_SIGNING_SECRET as string;
const T0 = new Date("2026-12-02T10:00:00Z");
const later = (ms: number) => new Date(T0.getTime() + ms);
const token = signTimestamp(SECRET, T0);
const ctx = (ms = 10_000, ip = "ip-a") => ({ ipHash: ip, signingSecret: SECRET, now: later(ms) });
const input = (postId: string, patch: Record<string, unknown> = {}) =>
  commentInput.parse({
    postId,
    authorName: "Ada",
    authorEmail: "ada@example.org",
    body: "A thoughtful comment.",
    ts: token,
    ...patch,
  });
const all = async () => db.select().from(comments);
const commentCount = async (id: string) =>
  (await db.select({ n: posts.commentCount }).from(posts).where(eq(posts.id, id)))[0]?.n;

describe("submission rules (research.md R-07)", () => {
  it("stores a valid comment as pending (pre-moderated) and never publishes it", async () => {
    const { published } = await seedFixtures();
    expect(await submit(input(published.id), ctx())).toEqual({ status: "pending" });
    expect((await all()).map((c) => c.status)).toEqual(["pending"]);
    expect(await findApprovedComments(published.id, 1)).toEqual([]);
  });

  it("rejects too-fast, expired and forged signatures without storing anything", async () => {
    const { published } = await seedFixtures();
    await expect(submit(input(published.id), ctx(1_000))).rejects.toBeInstanceOf(ValidationError);
    await expect(submit(input(published.id), ctx(86_400_001))).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(submit(input(published.id, { ts: "1.0" }), ctx())).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await all()).toHaveLength(0);
  });

  it("stores honeypot and link-stuffed submissions as spam, answering like a success", async () => {
    const { published } = await seedFixtures();
    expect(await submit(input(published.id, { website: "http://spam.test" }), ctx())).toEqual({
      status: "pending",
    });
    expect(
      await submit(
        input(published.id, { body: "buy https://a.test https://b.test www.c.test" }),
        ctx(),
      ),
    ).toEqual({ status: "pending" });
    expect((await all()).map((c) => c.status)).toEqual(["spam", "spam"]);
  });

  it("silently drops a duplicate body on the same post within 24 hours", async () => {
    const { published } = await seedFixtures();
    await submit(input(published.id), ctx());
    await submit(input(published.id, { body: "  a THOUGHTFUL   comment. " }), ctx(20_000));
    expect(await all()).toHaveLength(1);
    await submit(input(published.id), ctx(86_400_000 - 1)); // still inside the 24-hour window
    expect(await all()).toHaveLength(1);
  });

  it("refuses comments on non-public posts", async () => {
    const { draft } = await seedFixtures();
    await expect(submit(input(draft.id), ctx())).rejects.toBeInstanceOf(NotFoundError);
  });

  it("enforces 3 per 10 minutes and 20 per day per ip hash", async () => {
    const now = new Date("2026-12-02T10:01:00Z");
    for (let i = 0; i < 3; i++) await assertWithinLimit("comment", "ip-z", now);
    await expect(assertWithinLimit("comment", "ip-z", now)).rejects.toBeInstanceOf(
      RateLimitedError,
    );
    for (let i = 0; i < 20; i++) await assertWithinLimit("comment_daily", "ip-y", now);
    await expect(assertWithinLimit("comment_daily", "ip-y", now)).rejects.toBeInstanceOf(
      RateLimitedError,
    );
  });
});

describe("moderation and public lists", () => {
  it("approve/reject/spam adjust comment_count only around 'approved'", async () => {
    const { published } = await seedFixtures();
    await submit(input(published.id), ctx());
    await submit(input(published.id, { body: "Second comment here." }), ctx(11_000));
    const [a, b] = await all();
    expect(await moderate([a!.id, b!.id], "approved")).toEqual([published.id]);
    expect(await commentCount(published.id)).toBe(2);
    await moderate([a!.id], "approved"); // no-op
    expect(await commentCount(published.id)).toBe(2);
    await moderate([a!.id], "rejected");
    expect(await commentCount(published.id)).toBe(1);
    await moderate([b!.id], "spam");
    expect(await commentCount(published.id)).toBe(0);
  });

  it("lists approved comments only, oldest first, 50 per page, without emails", async () => {
    const { published } = await seedFixtures();
    const rows = Array.from({ length: 53 }, (_, i) => ({
      postId: published.id,
      authorName: `Reader ${i}`,
      authorEmail: "secret@example.org",
      body: `Comment number ${i}`,
      bodyHash: String(i).padStart(64, "0"),
      status: "approved" as const,
      ipHash: "x".repeat(64),
      createdAt: new Date(T0.getTime() + i * 1000),
    }));
    await db
      .insert(comments)
      .values([...rows, { ...rows[0]!, bodyHash: "p".repeat(64), status: "pending" as const }]);
    const p1 = await findApprovedComments(published.id, 1);
    const p2 = await findApprovedComments(published.id, 2);
    expect(p1).toHaveLength(COMMENTS_PAGE_SIZE);
    expect(p1[0]?.authorName).toBe("Reader 0");
    expect(p2.map((c) => c.authorName)).toEqual(["Reader 50", "Reader 51", "Reader 52"]);
    expect(JSON.stringify(p1)).not.toContain("secret@example.org");
  });
});
