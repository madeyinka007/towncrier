import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/config/env", () => ({ env: {} }));
vi.mock("@/config/site", () => ({ SITE: { url: "http://localhost:3000" } }));

const { checkIdTokenClaims, OAuthError, withTimeout } = await import("./oauth");

const now = 1_800_000_000_000;
const good = {
  iss: "https://accounts.google.com",
  aud: "client-1",
  exp: now / 1000 + 600,
  nonce: "n-1",
  sub: "1234",
  email: "Ada@Example.org",
  email_verified: true,
  name: "Ada",
};

describe("ID token checks (research.md R-23)", () => {
  it("accepts valid claims and normalizes the email", () => {
    expect(checkIdTokenClaims("google", good, { nonce: "n-1", audience: "client-1", now })).toEqual(
      {
        provider: "google",
        subject: "1234",
        email: "ada@example.org",
        emailVerified: true,
        name: "Ada",
      },
    );
  });

  it.each([
    ["issuer", { iss: "https://evil.example" }],
    ["audience", { aud: "other" }],
    ["expired", { exp: now / 1000 - 1 }],
    ["nonce", { nonce: "different" }],
    ["subject", { sub: "" }],
  ])("rejects a bad %s", (reason, override) => {
    expect(() =>
      checkIdTokenClaims(
        "google",
        { ...good, ...override },
        { nonce: "n-1", audience: "client-1", now },
      ),
    ).toThrow(new OAuthError(reason));
  });

  it("treats Apple's string email_verified as verified and uses Apple's issuer", () => {
    const id = checkIdTokenClaims(
      "apple",
      { ...good, iss: "https://appleid.apple.com", email_verified: "true" },
      { nonce: "n-1", audience: "client-1", now },
    );
    expect(id.emailVerified).toBe(true);
  });

  it("times provider calls out after the limit (constitution §4.6)", async () => {
    vi.useFakeTimers();
    const pending = withTimeout(new Promise(() => {}), 10_000);
    vi.advanceTimersByTime(10_000);
    await expect(pending).rejects.toThrow(new OAuthError("timeout"));
    vi.useRealTimers();
  });
});
