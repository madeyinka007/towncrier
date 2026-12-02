import { afterEach, describe, expect, it, vi } from "vitest";
import { fail, ok } from "@/lib/result";
import {
  NoVisitorError,
  NotFoundError,
  RateLimitedError,
  toActionError,
  USER_MESSAGES,
  ValidationError,
} from "./errors";

afterEach(() => vi.restoreAllMocks());

describe("toActionError (constitution §4.4)", () => {
  it("maps domain errors to user-safe messages", () => {
    expect(toActionError(new ValidationError("Fix it.", { body: "Too short." }))).toEqual({
      code: "VALIDATION",
      message: "Fix it.",
      fieldErrors: { body: "Too short." },
    });
    expect(toActionError(new RateLimitedError("like"))).toEqual({
      code: "RATE_LIMITED",
      message: USER_MESSAGES.RATE_LIMITED,
    });
    expect(toActionError(new NoVisitorError())).toEqual({
      code: "NO_VISITOR",
      message: USER_MESSAGES.NO_VISITOR,
    });
    expect(toActionError(new NotFoundError("x"))).toEqual({
      code: "NOT_FOUND",
      message: USER_MESSAGES.NOT_FOUND,
    });
  });

  it("never leaks internals for unexpected errors, but logs them", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = toActionError(new Error('relation "secret_table" does not exist at db.ts:42'));
    expect(out).toEqual({ code: "UNEXPECTED", message: USER_MESSAGES.UNEXPECTED });
    expect(JSON.stringify(out)).not.toContain("secret_table");
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("result helpers", () => {
  it("builds ok and fail results", () => {
    expect(ok(1)).toEqual({ ok: true, data: 1 });
    expect(fail({ code: "VALIDATION", message: "m" })).toEqual({
      ok: false,
      error: { code: "VALIDATION", message: "m" },
    });
  });
});
