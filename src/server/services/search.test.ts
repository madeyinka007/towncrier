import { describe, expect, it } from "vitest";
import { MAX_QUERY_LENGTH, searchHeading, searchParamsSchema } from "./search";

const parse = (raw: Record<string, unknown>) => searchParamsSchema.parse(raw);

describe("searchParams schema", () => {
  it("trims, collapses whitespace and keeps a valid query", () => {
    expect(parse({ q: "  central   bank " })).toEqual({
      q: "central bank",
      tag: undefined,
      topic: undefined,
      page: 1,
    });
  });

  it("truncates (never rejects) queries longer than 100 characters", () => {
    const out = parse({ q: "a".repeat(250) });
    expect(out.q).toHaveLength(MAX_QUERY_LENGTH);
  });

  it("treats blank queries as absent", () => {
    expect(parse({ q: "   " }).q).toBeUndefined();
  });

  it("ignores invalid tag, topic and page values", () => {
    expect(parse({ tag: "Not A Slug", topic: "../etc", page: "abc" })).toEqual({
      q: undefined,
      tag: undefined,
      topic: undefined,
      page: 1,
    });
    expect(parse({ tag: "inflation", page: "3" })).toMatchObject({ tag: "inflation", page: 3 });
  });

  it("takes the first of repeated params", () => {
    expect(parse({ q: ["first", "second"] }).q).toBe("first");
  });

  it("keeps hostile input as inert text for a bound parameter", () => {
    const payload = "<script>alert(1)</script>' OR 1=1; DROP TABLE posts;--";
    expect(parse({ q: payload }).q).toBe(payload);
  });

  it("survives non-string garbage", () => {
    expect(parse({ q: { nested: true }, page: { x: 1 } })).toEqual({
      q: undefined,
      tag: undefined,
      topic: undefined,
      page: 1,
    });
  });
});

describe("searchHeading", () => {
  it("prefers the query, then tag, then topic", () => {
    expect(searchHeading("rates", "Inflation", null)).toBe("Results for “rates”");
    expect(searchHeading(undefined, "Inflation", null)).toBe("Articles tagged Inflation");
    expect(searchHeading(undefined, null, "Elections 2027")).toBe(
      "Articles in topic Elections 2027",
    );
  });
});
