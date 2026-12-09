import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));

afterEach(() => vi.unstubAllEnvs());

describe("robots.txt (constitution §9.4 v2.0.1)", () => {
  it("in production disallows the API, search, every account route and /manage", async () => {
    vi.stubEnv("SITE_ENV", "production");
    const { default: robots } = await import("./robots");
    const result = await robots();
    const rules = [result.rules].flat()[0];
    expect(rules?.disallow).toEqual([
      "/api/",
      "/search",
      "/sign-in",
      "/account",
      "/auth/",
      "/manage",
    ]);
  });

  it("outside production blocks everything", async () => {
    vi.stubEnv("SITE_ENV", "local");
    const { default: robots } = await import("./robots");
    expect([(await robots()).rules].flat()[0]?.disallow).toBe("/");
  });
});
