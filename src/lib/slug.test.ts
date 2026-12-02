import { describe, expect, it } from "vitest";
import { isValidSlug, slugify, SLUG_MAX_LENGTH } from "./slug";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Central Bank Holds Rates Steady")).toBe("central-bank-holds-rates-steady");
  });

  it("strips accents, apostrophes and punctuation", () => {
    expect(slugify("Café's Révolution: 2027 & Beyond!")).toBe("cafes-revolution-2027-and-beyond");
  });

  it("never exceeds the maximum length and cuts on a word boundary", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(slug.endsWith("-")).toBe(false);
    expect(isValidSlug(slug)).toBe(true);
  });

  it("returns an empty string for input with no usable characters", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("isValidSlug", () => {
  it.each(["politics", "a-b-c", "2027-elections"])("accepts %s", (slug) => {
    expect(isValidSlug(slug)).toBe(true);
  });

  it.each(["", "Politics", "-lead", "trail-", "double--hyphen", "a_b", "<script>", "a".repeat(81)])(
    "rejects %j",
    (slug) => {
      expect(isValidSlug(slug)).toBe(false);
    },
  );
});
