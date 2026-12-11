import { describe, expect, it } from "vitest";
import { EXCERPT_MAX, excerptFromMarkdown } from "./excerpt";

describe("excerptFromMarkdown", () => {
  it("strips Markdown formatting, headings, images and code", () => {
    const md = [
      "## A heading",
      "",
      "The **council** voted _yesterday_ on the [budget](https://example.com).",
      "",
      "![A chart](towncrier/chart)",
      "",
      "```js\nconsole.log(1)\n```",
      "",
      "- First point",
      "> A quote with `code`",
    ].join("\n");
    expect(excerptFromMarkdown(md)).toBe(
      "The council voted yesterday on the budget. First point A quote with code",
    );
  });

  it("keeps short text whole", () => {
    expect(excerptFromMarkdown("Short story.")).toBe("Short story.");
  });

  it("cuts long text at a word boundary within the limit", () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const out = excerptFromMarkdown(long);
    expect(out.length).toBeLessThanOrEqual(EXCERPT_MAX);
    expect(out.endsWith("…")).toBe(true);
    expect(long.startsWith(out.slice(0, -1))).toBe(true);
  });

  it("returns an empty string for a body with no text", () => {
    expect(excerptFromMarkdown("![only](an-image)")).toBe("");
  });
});
