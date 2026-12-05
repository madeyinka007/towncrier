import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Outlined pill link for tag clouds, sort choices and filters (feature 002 design "chip"). The
 * current choice is filled with the accent and marked `aria-current`. Plain links, so sort and
 * filter controls work without JavaScript (research.md R-30).
 */
export function Chip({
  href,
  children,
  current = false,
  rel,
}: {
  href: string;
  children: string;
  current?: boolean;
  rel?: string;
}) {
  return (
    <Link
      href={href}
      rel={rel}
      aria-current={current ? "true" : undefined}
      className={cn(
        "touch-target type-category relative inline-block rounded-pill border px-12 py-6 transition-colors duration-base",
        current
          ? "border-accent bg-accent text-on-accent"
          : "border-border bg-surface text-heading hover:border-accent hover:text-accent",
      )}
    >
      {children}
    </Link>
  );
}
