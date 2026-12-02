import { describe, expect, it } from "vitest";
import { firstParam, pageParam, slugParam } from "./params";

describe("slugParam", () => {
  it("accepts valid slugs", () => {
    expect(slugParam.safeParse("central-bank-holds-rates").success).toBe(true);
  });
  it.each(["", "UPPER", "a b", "../etc/passwd", "<script>", "x".repeat(81), "trailing-"])(
    "rejects %j",
    (v) => {
      expect(slugParam.safeParse(v).success).toBe(false);
    },
  );
});

describe("pageParam", () => {
  it("defaults to 1 and parses integers", () => {
    expect(pageParam.parse(undefined)).toBe(1);
    expect(pageParam.parse("3")).toBe(3);
  });
  it.each(["0", "-1", "abc", "1.5", "1e3", " 2", "99999", "100000"])("rejects %j", (v) => {
    expect(pageParam.safeParse(v).success).toBe(false);
  });
});

describe("firstParam", () => {
  it("takes the first of repeated params", () => {
    expect(firstParam(["a", "b"])).toBe("a");
    expect(firstParam("x")).toBe("x");
    expect(firstParam(undefined)).toBeUndefined();
  });
});
