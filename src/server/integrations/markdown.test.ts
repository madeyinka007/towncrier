import type { Element, Root, RootContent } from "hast";
import { describe, expect, it } from "vitest";
import { findImagesWithoutAlt, markdownToHast } from "./markdown";

const SITE = "https://towncrier.example";

function walk(node: Root | RootContent, out: Element[] = []): Element[] {
  if (node.type === "element") out.push(node);
  if ("children" in node) for (const child of node.children) walk(child, out);
  return out;
}
const elements = (md: string) => walk(markdownToHast(md, SITE));
const tags = (md: string) => elements(md).map((e) => e.tagName);
const text = (md: string) => JSON.stringify(markdownToHast(md, SITE));

describe("markdownToHast (research.md R-05, constitution §7.3)", () => {
  it("renders the allowlisted elements", () => {
    const md = [
      "## Sub",
      "### Subsub",
      "#### Small",
      "",
      "Para with *em* and **strong** and `code`.",
      "",
      "- one",
      "- two",
      "",
      "1. first",
      "",
      "> quote",
      "",
      "```",
      "block",
      "```",
      "",
      "| a | b |",
      "| - | - |",
      "| 1 | 2 |",
      "",
      "[link](https://example.org)",
    ].join("\n");
    const t = tags(md);
    for (const tag of [
      "h2",
      "h3",
      "h4",
      "p",
      "em",
      "strong",
      "code",
      "ul",
      "ol",
      "li",
      "blockquote",
      "pre",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
      "a",
    ]) {
      expect(t).toContain(tag);
    }
  });

  it("demotes a body h1 so the page keeps a single h1", () => {
    expect(tags("# Title in body")).toEqual(["h2"]);
  });

  it("strips raw HTML, scripts and event handlers", () => {
    const out = text(
      'Hello <script>alert(1)</script><img src=x onerror="alert(2)"><iframe src="https://evil.test"></iframe><b onclick="x()">b</b>',
    );
    expect(out).not.toMatch(/script|onerror|onclick|iframe|alert\(2\)/);
  });

  it("drops javascript: and data: link targets", () => {
    const anchors = elements("[x](javascript:alert(1)) [y](data:text/html,hi)").filter(
      (e) => e.tagName === "a",
    );
    for (const a of anchors) expect(a.properties.href).toBeUndefined();
  });

  it("adds rel=noopener noreferrer to external links", () => {
    const [a] = elements("[ext](https://other.test/page)").filter((e) => e.tagName === "a");
    expect(a?.properties.rel).toEqual(["noopener", "noreferrer"]);
  });

  it("makes links to the site's own articles relative", () => {
    const [a] = elements(`[ours](${SITE}/article/some-story?x=1)`).filter((e) => e.tagName === "a");
    expect(a?.properties.href).toBe("/article/some-story?x=1");
    expect(a?.properties.rel).toBeUndefined();
  });

  it("turns a standalone image into a figure with a caption from its title", () => {
    const els = elements('![A harbour at dawn](cloudinary:towncrier/x/harbour "Photo: Desk")');
    const figure = els.find((e) => e.tagName === "figure");
    const img = els.find((e) => e.tagName === "img");
    expect(figure).toBeDefined();
    expect(img?.properties.src).toBe("cloudinary:towncrier/x/harbour");
    expect(img?.properties.alt).toBe("A harbour at dawn");
    expect(JSON.stringify(els.find((e) => e.tagName === "figcaption"))).toContain("Photo: Desk");
    expect(
      els.some(
        (e) =>
          e.tagName === "p" &&
          e.children.some((c) => c.type === "element" && c.tagName === "figure"),
      ),
    ).toBe(false);
  });

  it("drops images that are not Cloudinary assets", () => {
    expect(tags("![alt](https://tracker.test/pixel.gif)")).not.toContain("img");
  });
});

describe("findImagesWithoutAlt", () => {
  it("flags body images with empty alt text", () => {
    expect(findImagesWithoutAlt("![](a.jpg)\n\n![ok](b.jpg)\n\n![  ](c.png)")).toEqual([
      "a.jpg",
      "c.png",
    ]);
  });
});
