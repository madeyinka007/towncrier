import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { RATE_LIMITS } from "@/config/rate-limits";
import { deleteRateLimitsBefore } from "@/server/queries/rate-limits";
import { RateLimitedError } from "@/server/services/errors";
import { assertWithinLimit, isWithinLimit, windowStartFor } from "@/server/services/rate-limit";
import { closeTestPools, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

describe("rate limiting (fixed window, PostgreSQL-backed)", () => {
  const now = new Date("2026-12-01T10:05:30Z");

  it("allows exactly `limit` hits per window, then rejects", async () => {
    const { limit } = RATE_LIMITS.comment;
    for (let i = 0; i < limit; i++) await assertWithinLimit("comment", "ip-a", now);
    await expect(assertWithinLimit("comment", "ip-a", now)).rejects.toBeInstanceOf(
      RateLimitedError,
    );
  });

  it("keeps subjects and actions independent", async () => {
    for (let i = 0; i < RATE_LIMITS.comment.limit; i++)
      await assertWithinLimit("comment", "ip-a", now);
    await expect(assertWithinLimit("comment", "ip-b", now)).resolves.toBeUndefined();
    await expect(assertWithinLimit("newsletter", "ip-a", now)).resolves.toBeUndefined();
  });

  it("is atomic under concurrent hits", async () => {
    const { limit } = RATE_LIMITS.like;
    const results = await Promise.all(
      Array.from({ length: limit + 10 }, () => isWithinLimit("like", "visitor-1", now)),
    );
    expect(results.filter(Boolean)).toHaveLength(limit);
  });

  it("starts a fresh window after the window elapses", async () => {
    for (let i = 0; i < RATE_LIMITS.comment.limit; i++)
      await assertWithinLimit("comment", "ip-a", now);
    const later = new Date(now.getTime() + RATE_LIMITS.comment.windowSeconds * 1000);
    await expect(assertWithinLimit("comment", "ip-a", later)).resolves.toBeUndefined();
  });

  it("prunes expired windows", async () => {
    await assertWithinLimit("search", "ip-a", new Date("2026-11-01T00:00:00Z"));
    await assertWithinLimit("search", "ip-a", now);
    expect(await deleteRateLimitsBefore(windowStartFor(now, 86_400))).toBe(1);
  });
});
