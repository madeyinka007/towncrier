import { afterEach, describe, expect, it, vi } from "vitest";
import { logger, redact } from "./logger";

afterEach(() => vi.restoreAllMocks());

describe("logger (constitution §10.4)", () => {
  it("redacts emails and IP addresses", () => {
    expect(redact("user ada.lovelace@example.org from 203.0.113.7 and 2001:db8::1:2:3:4")).toBe(
      "user a***@example.org from [ip] and [ip]",
    );
  });

  it("redacts full and compressed IPv6 but leaves clock times alone", () => {
    expect(redact("a 2001:0db8:85a3:0000:0000:8a2e:0370:7334 b")).toBe("a [ip] b");
    expect(redact("a fe80::1 b ::1 c")).toBe("a [ip] b [ip] c");
    expect(redact("at 10:30:00 today")).toBe("at 10:30:00 today");
  });

  it("writes one JSON line with level, msg and fields, redacting strings and errors", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    logger.info("hello bob@example.org", { route: "/x", durationMs: 12 });
    logger.error("boom", { error: new Error("failed for 198.51.100.4") });
    const info = JSON.parse(String(out.mock.calls[0]?.[0]));
    expect(info).toMatchObject({
      level: "info",
      msg: "hello b***@example.org",
      route: "/x",
      durationMs: 12,
    });
    const error = JSON.parse(String(err.mock.calls[0]?.[0]));
    expect(error.level).toBe("error");
    expect(error.error.message).toBe("failed for [ip]");
  });
});
