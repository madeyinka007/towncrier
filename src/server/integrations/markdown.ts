import "server-only";
import type { Element, ElementContent, Root, RootContent } from "hast";
import rehypeSanitize, { type Options as SanitizeSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

/**
 * Article Markdown → sanitized HAST (research.md R-05, constitution §7.3, Principle VII).
 * Raw HTML is dropped by remark-rehype (no allowDangerousHtml) and anything outside the
 * allowlist is removed by rehype-sanitize. The tree is rendered to React by ArticleBody, which
 * maps images to next/image — no HTML string reaches the browser unsanitized.
 */
const SCHEMA: SanitizeSchema = {
  strip: ["script", "style"],
  clobberPrefix: "",
  tagNames: [
    "h2",
    "h3",
    "h4",
    "p",
    "br",
    "hr",
    "ul",
    "ol",
    "li",
    "a",
    "em",
    "strong",
    "del",
    "blockquote",
    "code",
    "pre",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "img",
    "figure",
    "figcaption",
  ],
  attributes: {
    a: ["href", "title"],
    img: ["src", "alt", "title"],
    th: ["align"],
    td: ["align"],
    ol: ["start"],
    code: [["className", /^language-[\w-]+$/]],
  },
  protocols: {
    href: ["http", "https", "mailto"],
    src: ["cloudinary"],
  },
  ancestors: { tbody: ["table"], td: ["table"], th: ["table"], thead: ["table"], tr: ["table"] },
  required: {},
};

type Parent = Root | Element;

function isElement(node: RootContent | ElementContent | undefined, tag?: string): node is Element {
  return node?.type === "element" && (tag === undefined || node.tagName === tag);
}

function isBlank(node: ElementContent): boolean {
  return node.type === "text" && node.value.trim() === "";
}

/** Links made safe/relative; unsafe images dropped; standalone images → figures. */
function transform(tree: Root, siteUrl: string): Root {
  const site = new URL(siteUrl);
  const visit = (parent: Parent) => {
    parent.children = parent.children.flatMap((child): Array<RootContent & ElementContent> => {
      if (!isElement(child)) return [child as RootContent & ElementContent];
      // Sanitize removed a disallowed src (anything that is not a Cloudinary asset): drop the image.
      if (child.tagName === "img" && typeof child.properties.src !== "string") return [];
      if (child.tagName === "a") rewriteLink(child, site);

      // A paragraph that only holds one image becomes <figure><img><figcaption/></figure>.
      if (child.tagName === "p") {
        const meaningful = child.children.filter((c) => !isBlank(c));
        const only = meaningful[0];
        if (meaningful.length === 1 && isElement(only, "img")) {
          return typeof only.properties.src === "string" ? [toFigure(only)] : [];
        }
      }
      visit(child);
      return [child];
    });
  };
  visit(tree);
  return tree;
}

function rewriteLink(link: Element, site: URL): void {
  const href = link.properties.href;
  if (typeof href !== "string") return;
  let url: URL;
  try {
    url = new URL(href, site);
  } catch {
    delete link.properties.href;
    return;
  }
  if (url.origin === site.origin) {
    link.properties.href = `${url.pathname}${url.search}${url.hash}`;
    delete link.properties.rel;
  } else if (url.protocol === "http:" || url.protocol === "https:") {
    link.properties.rel = ["noopener", "noreferrer"];
  }
}

function toFigure(img: Element): Element {
  const caption = typeof img.properties.title === "string" ? img.properties.title.trim() : "";
  delete img.properties.title;
  const children: ElementContent[] = [img];
  if (caption) {
    children.push({
      type: "element",
      tagName: "figcaption",
      properties: {},
      children: [{ type: "text", value: caption }],
    });
  }
  return { type: "element", tagName: "figure", properties: {}, children };
}

/** Body h1 → h2 so the page keeps a single h1 (§5.7). Runs before sanitize, which drops h1. */
function demoteH1() {
  return (tree: Root) => {
    const visit = (parent: Parent) => {
      for (const child of parent.children) {
        if (!isElement(child)) continue;
        if (child.tagName === "h1") child.tagName = "h2";
        visit(child);
      }
    };
    visit(tree);
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(demoteH1)
  .use(rehypeSanitize, SCHEMA);

export function markdownToHast(markdown: string, siteUrl: string): Root {
  const mdast = processor.parse(markdown);
  const hast = processor.runSync(mdast) as Root;
  return transform(hast, siteUrl);
}

/** Body images with empty alt text; the import script rejects these (§7.3). */
export function findImagesWithoutAlt(markdown: string): string[] {
  const missing: string[] = [];
  for (const match of markdown.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    if ((match[1] ?? "").trim() === "") missing.push(match[2] ?? "");
  }
  return missing;
}
