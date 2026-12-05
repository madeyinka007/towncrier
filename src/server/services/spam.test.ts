import { describe, expect, it } from "vitest";
import { signTimestamp } from "@/lib/form-signature";
import { ValidationError } from "./errors";
import { assertFormTimestamp, countLinks, looksLikeSpam, messageHash } from "./spam";

const SECRET = "test-form-signing-secret-0123456789";

describe("spam signals (shared by comments and tips)", () => {
  it("counts links", () => {
    expect(countLinks("see https://a.test and www.b.test and http://c.test")).toBe(3);
    expect(countLinks("no links here")).toBe(0);
  });

  it("hashes text case- and whitespace-insensitively", () => {
    expect(messageHash("Great   piece")).toBe(messageHash("great piece "));
    expect(messageHash("Great piece")).not.toBe(messageHash("Great pieces"));
  });

  it("flags a filled honeypot or more than two links", () => {
    expect(looksLikeSpam({ honeypot: "", text: "one https://a.test two https://b.test" })).toBe(
      false,
    );
    expect(looksLikeSpam({ honeypot: "", text: "https://a https://b https://c" })).toBe(true);
    expect(looksLikeSpam({ honeypot: "bot", text: "hello" })).toBe(true);
  });

  it("accepts a form timestamp only between 3 s and 24 h old", () => {
    const issued = new Date("2026-12-05T10:00:00Z");
    const token = signTimestamp(SECRET, issued);
    const at = (ms: number) => new Date(issued.getTime() + ms);
    expect(() => assertFormTimestamp(token, SECRET, at(1_000))).toThrow(ValidationError);
    expect(() => assertFormTimestamp(token, SECRET, at(5_000))).not.toThrow();
    expect(() => assertFormTimestamp(token, SECRET, at(25 * 3_600_000))).toThrow(ValidationError);
    expect(() => assertFormTimestamp("forged", SECRET, at(5_000))).toThrow(ValidationError);
  });
});
