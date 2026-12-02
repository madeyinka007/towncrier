import { describe, expect, it } from "vitest";
import { buildTagText, countWords, readingMinutes } from "./reading-time";

describe("readingMinutes", () => {
  it("rounds up at 200 words per minute", () => {
    expect(readingMinutes(200)).toBe(1);
    expect(readingMinutes(201)).toBe(2);
    expect(readingMinutes(1000)).toBe(5);
  });

  it("is at least one minute", () => {
    expect(readingMinutes(0)).toBe(1);
    expect(readingMinutes(-5)).toBe(1);
    expect(readingMinutes(Number.NaN)).toBe(1);
  });
});

describe("countWords", () => {
  it("counts prose and ignores markdown syntax, code blocks and image URLs", () => {
    const md =
      "## Heading Here\n\nOne two [three](https://x.test) four.\n\n```\nignored code\n```\n\n![alt](a.jpg)";
    expect(countWords(md)).toBe(6);
  });
});

describe("buildTagText", () => {
  it("joins unique trimmed names", () => {
    expect(buildTagText([" Inflation ", "Rates", "Inflation", ""])).toBe("Inflation Rates");
  });
});
