import { describe, expect, it } from "vitest";
import { generateToken, hashToken, TOKEN_PATTERN } from "./tokens";

describe("tokens (research.md R-21, R-22)", () => {
  it("generates 32-byte base64url tokens that are unique", () => {
    const a = generateToken();
    expect(a).toMatch(TOKEN_PATTERN);
    expect(Buffer.from(a, "base64url")).toHaveLength(32);
    expect(generateToken()).not.toBe(a);
  });

  it("stores only a SHA-256 hex digest", () => {
    const h = hashToken("abc");
    expect(h).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(h).not.toContain("abc");
  });
});
