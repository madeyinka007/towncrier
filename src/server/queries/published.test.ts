import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { publishedPostsWhere } from "./published";

describe("publishedPostsWhere", () => {
  const { sql, params } = new PgDialect().sqlToQuery(publishedPostsWhere());

  it("requires status = published (never draft, scheduled or archived)", () => {
    expect(sql).toContain('"posts"."status" = $1');
    expect(params).toEqual(["published"]);
  });

  it("hides future-dated posts by requiring published_at <= now()", () => {
    expect(sql).toContain('"posts"."published_at" <= now()');
  });
});
