import { describe, expect, it } from "vitest";
import {
  listingCanonical,
  listingHref,
  listingNoindex,
  parseFilterSlug,
  parseSort,
  totalPages,
} from "./listing";

describe("listing rules (research.md R-29)", () => {
  it("parses sort values, defaulting unknown ones to newest", () => {
    expect(parseSort(undefined)).toBe("newest");
    expect(parseSort("most-read")).toBe("most-read");
    expect(parseSort(["oldest", "newest"])).toBe("oldest");
    expect(parseSort("random")).toBe("newest");
  });

  it("accepts only slug-shaped filters", () => {
    expect(parseFilterSlug("politics")).toBe("politics");
    expect(parseFilterSlug("Politics!")).toBeNull();
    expect(parseFilterSlug(undefined)).toBeNull();
  });

  it("builds links without default params", () => {
    expect(listingHref("/topic/x")).toBe("/topic/x");
    expect(listingHref("/topic/x", { sort: "newest", page: 1 })).toBe("/topic/x");
    expect(listingHref("/topic/x", { sort: "oldest", page: 3 })).toBe(
      "/topic/x?sort=oldest&page=3",
    );
    expect(listingHref("/author/a", { page: 2, filter: { category: "politics" } })).toBe(
      "/author/a?category=politics&page=2",
    );
  });

  it("points variants at the newest, unfiltered page and marks them noindex", () => {
    expect(listingCanonical("/tag/t", { sort: "most-read", page: 2 })).toBe("/tag/t?page=2");
    expect(listingCanonical("/author/a", { filter: { category: "politics" } })).toBe("/author/a");
    expect(listingNoindex({ sort: "newest", page: 4 })).toBe(false);
    expect(listingNoindex({ sort: "oldest" })).toBe(true);
    expect(listingNoindex({ filter: { category: "politics" } })).toBe(true);
    expect(listingNoindex({ filter: { category: null } })).toBe(false);
  });

  it("counts pages, with at least one", () => {
    expect(totalPages(0, 12)).toBe(1);
    expect(totalPages(12, 12)).toBe(1);
    expect(totalPages(13, 12)).toBe(2);
  });
});
