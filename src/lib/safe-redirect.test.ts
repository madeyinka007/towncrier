import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-redirect";

describe("safeNextPath (constitution §11.3)", () => {
  it("keeps same-origin relative paths with query and hash", () => {
    expect(safeNextPath("/article/a-story")).toBe("/article/a-story");
    expect(safeNextPath("/topic/x?sort=oldest#tip")).toBe("/topic/x?sort=oldest#tip");
  });

  it("rejects absolute, protocol-relative, backslash and scheme tricks", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "%2F%2Fevil.example",
      "/%2F/evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      "/javascript:alert(1)",
      "relative/path",
      "",
      null,
      undefined,
      "/%E0%A4%A",
      `/${"a".repeat(600)}`,
    ]) {
      expect(safeNextPath(bad as string), String(bad)).toBe("/");
    }
  });

  it("uses the given fallback", () => {
    expect(safeNextPath("//x", "/account")).toBe("/account");
  });
});
