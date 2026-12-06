import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/queries/readers", () => ({}));
vi.mock("@/server/integrations/oauth", () => ({}));

const { decideLink } = await import("./oauth-accounts");
const { displayNameFor, maskEmail } = await import("./names");

describe("account linking decisions (research.md R-23)", () => {
  it("a known provider identity signs in to its account", () => {
    expect(
      decideLink({ identityAccountId: "a1", emailVerified: false, emailAccountId: "a2" }),
    ).toEqual({ kind: "existing-identity", accountId: "a1" });
  });

  it("a verified email matching an account links to it", () => {
    expect(
      decideLink({ identityAccountId: null, emailVerified: true, emailAccountId: "a2" }),
    ).toEqual({ kind: "link-by-email", accountId: "a2" });
  });

  it("an unverified email never links or creates", () => {
    expect(
      decideLink({ identityAccountId: null, emailVerified: false, emailAccountId: "a2" }),
    ).toEqual({ kind: "reject", reason: "email-not-verified" });
  });

  it("a new verified email (e.g. an Apple private relay address) creates an account", () => {
    expect(
      decideLink({ identityAccountId: null, emailVerified: true, emailAccountId: null }),
    ).toEqual({ kind: "create" });
  });
});

describe("names", () => {
  it("uses the provider name, else a readable form of the email", () => {
    expect(displayNameFor("  Ada   Lovelace ", "x@y.z")).toBe("Ada Lovelace");
    expect(displayNameFor(null, "ada.lovelace@example.org")).toBe("Ada Lovelace");
    expect(displayNameFor("", "@example.org")).toBe("Reader");
  });

  it("masks emails on the confirm page", () => {
    expect(maskEmail("ada@example.org")).toBe("a••@example.org");
  });
});
