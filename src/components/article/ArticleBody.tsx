import type { Element, Root } from "hast";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import Image from "next/image";
import Link from "next/link";
import type { ComponentProps } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

/**
 * Renders the sanitized article tree (research.md R-05) as React — no HTML strings. Images go
 * through next/image (Cloudinary loader); site-relative links use next/link (§9.5).
 */
function BodyImage({ src, alt }: ComponentProps<"img">) {
  if (typeof src !== "string") return null;
  return (
    <Image
      src={src.replace(/^cloudinary:/, "")}
      alt={alt ?? ""}
      width={1200}
      height={800}
      sizes="(min-width: 1024px) 770px, 100vw"
      className="h-auto w-full"
    />
  );
}

function BodyLink({ href, children, ...rest }: ComponentProps<"a">) {
  if (typeof href === "string" && href.startsWith("/")) {
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

/** Scrollable blocks must be keyboard reachable (WCAG 2.1.1, axe scrollable-region-focusable). */
function BodyPre(props: ComponentProps<"pre">) {
  return <pre role="region" aria-label="Code sample" tabIndex={0} {...props} />;
}

function BodyTable(props: ComponentProps<"table">) {
  return (
    <div className="article-table" role="region" aria-label="Data table" tabIndex={0}>
      <table {...props} />
    </div>
  );
}

export function ArticleBody({ tree }: { tree: Root | Element }) {
  return (
    <div className="article-content type-body-lg text-body">
      {toJsxRuntime(tree, {
        Fragment,
        jsx,
        jsxs,
        components: { img: BodyImage, a: BodyLink, pre: BodyPre, table: BodyTable },
      })}
    </div>
  );
}
