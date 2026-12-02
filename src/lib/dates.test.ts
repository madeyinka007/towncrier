import { describe, expect, it } from "vitest";
import { formatLongDate, utcDay } from "./dates";

describe("formatLongDate", () => {
  it("spells the date out in UTC", () => {
    expect(formatLongDate(new Date("2026-07-02T23:30:00Z"))).toBe("July 2, 2026");
    expect(formatLongDate("2026-01-01T00:00:00Z")).toBe("January 1, 2026");
  });
});

describe("utcDay", () => {
  it("returns the UTC calendar day", () => {
    expect(utcDay(new Date("2026-07-02T23:59:59Z"))).toBe("2026-07-02");
  });
});
