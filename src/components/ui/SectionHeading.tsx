import Link from "next/link";
import type { ReactNode } from "react";

interface SectionHeadingProps {
  children: ReactNode;
  /** Optional link for the title (e.g. a category page). */
  href?: string;
  as?: "h2" | "h3";
  id?: string;
  /** Right-hand link or controls, e.g. "View all" or the Highlights pager (feature 002). */
  action?: ReactNode;
}

/**
 * Block title over a 2px hairline with a 30px accent bar at its left end (Locapitol
 * SectionHeading). Opens every homepage block, sidebar widget and Related Posts.
 */
export function SectionHeading({
  children,
  href,
  as: Tag = "h2",
  id,
  action,
}: SectionHeadingProps) {
  return (
    <div className="relative mb-24 flex items-center justify-between gap-12 border-b-2 border-hairline after:absolute after:-bottom-rule after:left-0 after:h-rule after:w-heading-bar after:bg-accent">
      <Tag id={id} className="type-section-title m-0 text-heading">
        {href ? (
          <Link href={href} className="transition-colors duration-base hover:text-accent">
            {children}
          </Link>
        ) : (
          children
        )}
      </Tag>
      {action}
    </div>
  );
}
