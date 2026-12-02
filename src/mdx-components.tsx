import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * Design-system typography for MDX pages (the privacy policy). Required by @next/mdx in the
 * App Router. Prose uses the same `.article-content` styles as articles.
 */
function MdxLink({ href = "", children, ...rest }: ComponentProps<"a">) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}

function MdxTable(props: ComponentProps<"table">) {
  return (
    <div className="article-table" role="region" aria-label="Table" tabIndex={0}>
      <table {...props} />
    </div>
  );
}

const components: MDXComponents = {
  h1: ({ children, ...props }) => (
    <h1 className="type-article-title m-0 mb-20 text-heading" {...props}>
      {children}
    </h1>
  ),
  a: MdxLink,
  table: MdxTable,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
