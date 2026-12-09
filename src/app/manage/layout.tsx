import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = {
  title: { default: "Manage", template: "%s · Manage" },
  robots: { index: false, follow: false },
};

const AREAS = [
  ["/manage/posts", "Posts"],
  ["/manage/categories", "Categories"],
  ["/manage/tags", "Tags"],
  ["/manage/topics", "Topics"],
  ["/manage/authors", "Authors"],
  ["/manage/comments", "Comments"],
  ["/manage/images", "Images"],
  ["/manage/changes", "Changes"],
] as const;

/**
 * Management route shell (feature 003, constitution v4 §7.1). No sign-in: the proxy and each page
 * return 404 while FEATURE_MANAGE_ROUTE is off; responses are no-store and noindex.
 */
export default function ManageLayout({ children }: { children: ReactNode }) {
  return (
    <Container className="py-30">
      <p className="type-label m-0 mb-12 text-meta">
        Content management · changes are public within a minute and recorded in Changes.
      </p>
      <nav
        aria-label="Manage"
        className="mb-30 flex flex-wrap gap-22 border-b border-border-nav pb-12"
      >
        <Link href="/manage" className="type-menu text-meta hover:text-heading">
          Overview
        </Link>
        {AREAS.map(([href, label]) => (
          <Link key={href} href={href} className="type-menu text-meta hover:text-heading">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </Container>
  );
}
