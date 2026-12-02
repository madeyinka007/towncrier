import { describe, expect, it } from "vitest";
import { isValidVisitorId, readVisitorId, VISITOR_COOKIE, VISITOR_HEADER } from "./visitor";

const ID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";
const cookies = (value?: string) => ({
  get: (name: string) => (name === VISITOR_COOKIE && value ? { value } : undefined),
});

describe("visitor id", () => {
  it("accepts only UUIDv4 values", () => {
    expect(isValidVisitorId(ID)).toBe(true);
    expect(isValidVisitorId("not-a-uuid")).toBe(false);
    expect(isValidVisitorId("3f2b8c1e-9a4d-1e6f-8b2a-1c3d5e7f9a0b")).toBe(false);
    expect(isValidVisitorId("<script>alert(1)</script>")).toBe(false);
    expect(isValidVisitorId(undefined)).toBe(false);
  });

  it("prefers the cookie and falls back to the forwarded header", () => {
    expect(readVisitorId(cookies(ID), new Headers())).toBe(ID);
    expect(readVisitorId(cookies(), new Headers({ [VISITOR_HEADER]: ID }))).toBe(ID);
    expect(readVisitorId(cookies("bogus"), new Headers())).toBeNull();
  });
});
