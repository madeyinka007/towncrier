import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { openRoundTrip, sealRoundTrip, OAUTH_STATE_TTL_MS } = await import("./oauth-state");

const SECRET = "s".repeat(32);
const value = { state: "st", nonce: "no", codeVerifier: "cv", next: "/a", issuedAt: 1_000_000 };

describe("sealed OAuth state", () => {
  it("round-trips and rejects tampering, other secrets and expiry", () => {
    const sealed = sealRoundTrip(value, SECRET);
    expect(openRoundTrip(sealed, SECRET, 1_000_001)).toEqual(value);
    expect(openRoundTrip(`${sealed}x`, SECRET, 1_000_001)).toBeNull();
    expect(openRoundTrip(sealed, "t".repeat(32), 1_000_001)).toBeNull();
    expect(openRoundTrip(sealed, SECRET, 1_000_000 + OAUTH_STATE_TTL_MS + 1)).toBeNull();
    expect(openRoundTrip(undefined, SECRET)).toBeNull();
  });
});
