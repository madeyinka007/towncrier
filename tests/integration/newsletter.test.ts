import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { newsletterSubscribers } from "@/server/db/schema";
import { setSubscriberStatus } from "@/server/queries/newsletter";
import { RateLimitedError } from "@/server/services/errors";
import { newsletterInput, subscribe, SUBSCRIBED_MESSAGE } from "@/server/services/newsletter";
import { assertWithinLimit } from "@/server/services/rate-limit";
import { closeTestPools, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

const rows = () => db.select().from(newsletterSubscribers);
const sub = (email: string, source = "/", company = "") =>
  subscribe(newsletterInput.parse({ email, source, company }));

describe("newsletter (constitution §8.6)", () => {
  it("stores one lowercased row however the address is capitalised, with the same message", async () => {
    expect(await sub("A@Example.com")).toEqual({ message: SUBSCRIBED_MESSAGE });
    expect(await sub("a@example.com", "/category/business")).toEqual({
      message: SUBSCRIBED_MESSAGE,
    });
    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      email: "a@example.com",
      status: "active",
      source: "/category/business",
    });
  });

  it("reactivates an unsubscribed address and refreshes consent", async () => {
    await sub("b@example.com");
    const [first] = await rows();
    expect(await setSubscriberStatus("B@example.com", "unsubscribed")).toBe(true);
    await new Promise((r) => setTimeout(r, 10));
    await sub("b@example.com");
    const [again] = await rows();
    expect(again?.status).toBe("active");
    expect(again!.consentAt.getTime()).toBeGreaterThan(first!.consentAt.getTime());
  });

  it("ignores a filled honeypot but answers the same", async () => {
    expect(await sub("bot@example.com", "/", "Acme Inc")).toEqual({ message: SUBSCRIBED_MESSAGE });
    expect(await rows()).toHaveLength(0);
  });

  it("rejects a raw duplicate insert at the database level (unique lower(email))", async () => {
    await sub("c@example.com");
    await expect(
      db.insert(newsletterSubscribers).values({ email: "C@EXAMPLE.COM", source: "/" }),
    ).rejects.toThrow();
  });

  it("limits attempts to 5 per hour per ip hash", async () => {
    const now = new Date("2026-12-02T10:00:00Z");
    for (let i = 0; i < 5; i++) await assertWithinLimit("newsletter", "ip-n", now);
    await expect(assertWithinLimit("newsletter", "ip-n", now)).rejects.toBeInstanceOf(
      RateLimitedError,
    );
  });
});
