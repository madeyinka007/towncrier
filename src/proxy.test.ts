import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/services/route-gate", () => {
  const pass = async () => ({ kind: "pass" });
  return {
    gateArticle: pass,
    gateAuthor: pass,
    gateCategory: pass,
    gateHome: pass,
    gateTag: pass,
    gateTopic: pass,
  };
});
vi.mock("@/config/features", () => ({ readerAccountsEnabled: () => false }));

const { buildCsp, isAccountPath, SIGN_IN_FORM_HOSTS } = await import("./proxy");

describe("proxy helpers (feature 002 Release B)", () => {
  it("adds the Google and Apple form-action hosts only while accounts are on (R-24)", () => {
    expect(buildCsp("n")).toContain("form-action 'self';");
    expect(buildCsp("n", true)).toContain(`form-action 'self' ${SIGN_IN_FORM_HOSTS}`);
  });

  it("recognises the account routes", () => {
    for (const p of [
      "/sign-in",
      "/sign-in?token=x",
      "/account",
      "/account/saved",
      "/auth/google",
    ]) {
      expect(isAccountPath(p.split("?")[0]!), p).toBe(true);
    }
    for (const p of ["/", "/accounts-payable", "/article/sign-in", "/authors"]) {
      expect(isAccountPath(p), p).toBe(false);
    }
  });
});
