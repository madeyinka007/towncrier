import { describe, expect, it } from "vitest";
import { INTENT_TTL_MS, signIntent, verifyIntent } from "./signed-intent";

const SECRET = "a".repeat(32);
const ID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";
const now = new Date("2026-12-05T10:00:00Z");

describe("signed intents (research.md R-25)", () => {
  it("round-trips the three intent kinds", () => {
    for (const intent of [
      { kind: "save", postId: ID } as const,
      { kind: "follow", target: "topic", id: ID } as const,
      { kind: "follow", target: "author", id: ID } as const,
    ]) {
      expect(verifyIntent(signIntent(intent, SECRET, now), SECRET, now)).toEqual(intent);
    }
  });

  it("rejects tampering, another secret and expiry after one hour", () => {
    const token = signIntent({ kind: "save", postId: ID }, SECRET, now);
    expect(verifyIntent(token.replace("save", "save"), SECRET, now)).not.toBeNull();
    expect(verifyIntent(token.replace(ID, ID.replace("3f", "4f")), SECRET, now)).toBeNull();
    expect(verifyIntent(token, "b".repeat(32), now)).toBeNull();
    expect(verifyIntent(token, SECRET, new Date(now.getTime() + INTENT_TTL_MS + 1))).toBeNull();
    expect(verifyIntent("garbage", SECRET, now)).toBeNull();
    expect(verifyIntent(null, SECRET, now)).toBeNull();
  });
});
