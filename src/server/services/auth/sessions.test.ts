import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/queries/readers", () => ({}));
vi.mock("@/config/site", () => ({ SITE: { url: "http://localhost:3000" } }));

const { sessionCookie, sessionCookieName, sessionRenewal, SESSION_MAX_AGE_MS, SESSION_TTL_MS } =
  await import("./sessions");

const DAY = 86_400_000;
const created = new Date("2026-01-01T00:00:00Z");
const at = (days: number) => new Date(created.getTime() + days * DAY);

describe("session renewal (research.md R-21)", () => {
  it("does nothing while more than 15 days remain", () => {
    expect(sessionRenewal(created, at(30), at(10))).toBeNull();
  });

  it("slides to 30 days when fewer than 15 remain", () => {
    expect(sessionRenewal(created, at(30), at(20))).toEqual(at(50));
  });

  it("never extends past the 180-day absolute cap", () => {
    expect(sessionRenewal(created, at(170), at(160))).toEqual(at(180));
  });

  it("expires at the sliding expiry or the absolute cap", () => {
    expect(sessionRenewal(created, at(30), at(30))).toBe("expired");
    expect(sessionRenewal(created, at(200), at(180))).toBe("expired");
  });

  it("uses an HttpOnly, Lax cookie that lives no longer than the cap", () => {
    expect(sessionCookieName()).toBe("tc_session");
    expect(sessionCookie("t")).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(sessionCookie("t").maxAge * 1000).toBe(SESSION_MAX_AGE_MS);
    expect(SESSION_TTL_MS).toBe(30 * DAY);
  });
});
