import { describe, expect, it } from "vitest";
import { isSameOrigin } from "./same-origin";

describe("isSameOrigin (feature 003 research.md R-04)", () => {
  const site = "https://staging.example.com";

  it("accepts the site's own origin", () => {
    expect(isSameOrigin("https://staging.example.com", site)).toBe(true);
    expect(isSameOrigin("https://staging.example.com", `${site}/`)).toBe(true);
  });

  it("rejects a missing Origin header (Next lets these through)", () => {
    expect(isSameOrigin(null, site)).toBe(false);
    expect(isSameOrigin("", site)).toBe(false);
  });

  it("rejects other hosts, schemes and ports", () => {
    expect(isSameOrigin("https://evil.example.com", site)).toBe(false);
    expect(isSameOrigin("http://staging.example.com", site)).toBe(false);
    expect(isSameOrigin("https://staging.example.com:8443", site)).toBe(false);
    expect(isSameOrigin("https://staging.example.com.evil.io", site)).toBe(false);
  });

  it("rejects malformed values", () => {
    expect(isSameOrigin("null", site)).toBe(false);
    expect(isSameOrigin("not a url", site)).toBe(false);
  });
});
