import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { tips } from "@/server/db/schema";
import { signTimestamp } from "@/lib/form-signature";
import { ValidationError } from "@/server/services/errors";
import { assertWithinLimit } from "@/server/services/rate-limit";
import { submitTip, tipInput } from "@/server/services/tips";
import { closeTestPools, resetDb, seedFixtures } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

const SECRET = process.env.FORM_SIGNING_SECRET as string;
const IP = "a".repeat(64);
const issued = new Date("2026-12-05T10:00:00Z");
const later = new Date(issued.getTime() + 10_000);

const input = (overrides: Record<string, string> = {}) =>
  tipInput.parse({
    message: "The bus depot on Mill Lane is closing next month.",
    source: "/category/politics",
    ts: signTimestamp(SECRET, issued),
    ...overrides,
  });

describe("tips service (FR-022, data-model.md § tips)", () => {
  it("stores a valid tip with its source, ip hash and message hash", async () => {
    await submitTip(input({ name: "Ada", contactEmail: "ADA@Example.org " }), {
      ipHash: IP,
      signingSecret: SECRET,
      now: later,
    });
    const [row] = await db.select().from(tips);
    expect(row).toMatchObject({
      source: "/category/politics",
      ipHash: IP,
      status: "new",
      name: "Ada",
      contactEmail: "ada@example.org",
    });
    expect(row?.messageHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("records the intended author on author-page tips", async () => {
    const { author } = await seedFixtures();
    await submitTip(input({ source: "/author/jane-doe", authorId: author.id }), {
      ipHash: IP,
      signingSecret: SECRET,
      now: later,
    });
    const [row] = await db.select().from(tips);
    expect(row?.authorId).toBe(author.id);
  });

  it("stores honeypot and link-heavy tips as spam behind a normal success", async () => {
    await submitTip(input({ website: "https://bot.example" }), {
      ipHash: IP,
      signingSecret: SECRET,
      now: later,
    });
    await submitTip(
      input({ message: "see https://a.test https://b.test https://c.test now please" }),
      { ipHash: "b".repeat(64), signingSecret: SECRET, now: later },
    );
    const rows = await db.select().from(tips);
    expect(rows.map((r) => r.status)).toEqual(["spam", "spam"]);
  });

  it("does not store the same message from the same IP twice within 24 h", async () => {
    const ctx = { ipHash: IP, signingSecret: SECRET, now: later };
    await submitTip(input(), ctx);
    await submitTip(
      input({ message: "  the bus depot on mill lane is CLOSING next month. " }),
      ctx,
    );
    expect(await db.select().from(tips)).toHaveLength(1);
  });

  it("rejects forms submitted too fast or with a forged signature", async () => {
    await expect(
      submitTip(input(), {
        ipHash: IP,
        signingSecret: SECRET,
        now: new Date(issued.getTime() + 500),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      submitTip(input({ ts: "forged" }), { ipHash: IP, signingSecret: SECRET, now: later }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await db.select().from(tips)).toHaveLength(0);
  });

  it("validates fields and the source page", () => {
    expect(tipInput.safeParse({ message: "too short", source: "/category/x" }).success).toBe(false);
    expect(
      tipInput.safeParse({ message: "long enough message", source: "https://evil.example" })
        .success,
    ).toBe(false);
    expect(
      tipInput.safeParse({ message: "x".repeat(5001), source: "/category/politics" }).success,
    ).toBe(false);
  });

  it("rate-limits tips to 3 per IP per hour (§8.9)", async () => {
    const ip = "c".repeat(64);
    for (let i = 0; i < 3; i++) await assertWithinLimit("tip", ip);
    await expect(assertWithinLimit("tip", ip)).rejects.toThrow();
  });
});
