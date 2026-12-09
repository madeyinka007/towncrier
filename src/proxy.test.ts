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
const flags = vi.hoisted(() => ({ manage: false }));
vi.mock("@/config/features", () => ({
  readerAccountsEnabled: () => false,
  manageRouteEnabled: () => flags.manage,
}));

const { NextRequest } = await import("next/server");
const { buildCsp, isAccountPath, isManagePath, proxy, SIGN_IN_FORM_HOSTS } =
  await import("./proxy");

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

describe("proxy: management route (feature 003)", () => {
  const request = (path: string, method = "GET") =>
    new NextRequest(new URL(path, "http://localhost:3000"), { method });

  it("recognises /manage and its sub-paths only", () => {
    for (const p of ["/manage", "/manage/", "/manage/posts", "/manage/posts/new"]) {
      expect(isManagePath(p), p).toBe(true);
    }
    for (const p of ["/", "/managers", "/article/manage", "/manage-things"]) {
      expect(isManagePath(p), p).toBe(false);
    }
  });

  it("rewrites every /manage request to the not-found page while the route is off", async () => {
    flags.manage = false;
    for (const path of ["/manage", "/manage/posts/new"]) {
      const response = await proxy(request(path));
      expect(response.headers.get("x-middleware-rewrite"), path).toContain("/__not-found");
    }
    // Server Action POSTs: a bare 404, never action dispatch.
    const post = await proxy(request("/manage/posts/new", "POST"));
    expect(post.status).toBe(404);
    expect(post.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("allows blob: image previews on /manage only", () => {
    expect(buildCsp("n")).not.toContain("blob:");
    expect(buildCsp("n", false, true)).toMatch(/img-src [^;]*blob:/);
  });

  it("serves /manage with no-store and noindex while the route is on", async () => {
    flags.manage = true;
    const response = await proxy(request("/manage/posts"));
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    flags.manage = false;
  });
});
