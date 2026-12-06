import Link from "next/link";
import { Icon } from "./icons/Icon";
import { cn } from "@/lib/cn";

interface PaginationProps {
  page: number;
  totalPages: number;
  /** Builds the href for a page number. Page 1 should map to the parameterless URL (§9.2). */
  hrefFor: (page: number) => string;
  label?: string;
  className?: string;
}

const pill =
  "touch-target relative inline-flex size-pager items-center justify-center rounded-pill border type-small transition-colors duration-base";
/** Resting colours; kept out of `pill` so the current page's accent fill is never overridden. */
const idle = "border-hairline bg-surface text-heading";

/** Round 32px pager buttons built from real links (Locapitol Pagination; constitution §9.2). */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  label = "Pagination",
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const pages = pageWindow(page, totalPages);
  return (
    <nav aria-label={label} className={cn("flex justify-center", className ?? "mt-30")}>
      <ul className="m-0 flex list-none items-center gap-8 p-0">
        <li>
          {page > 1 ? (
            <Link
              href={hrefFor(page - 1)}
              rel="prev"
              className={cn(pill, idle, "hover:border-accent hover:bg-accent hover:text-on-accent")}
            >
              <Icon name="angle-left" label="Previous page" />
            </Link>
          ) : (
            <span
              className={cn(pill, "border-hairline bg-surface text-disabled")}
              aria-hidden="true"
            >
              <Icon name="angle-left" />
            </span>
          )}
        </li>
        {pages.map((p, i) =>
          p === null ? (
            <li key={`gap-${i}`} aria-hidden="true" className="type-small text-meta">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={hrefFor(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={cn(
                  pill,
                  p === page
                    ? "border-accent bg-accent text-on-accent"
                    : cn(idle, "hover:border-accent hover:bg-accent hover:text-on-accent"),
                )}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < totalPages ? (
            <Link
              href={hrefFor(page + 1)}
              rel="next"
              className={cn(pill, idle, "hover:border-accent hover:bg-accent hover:text-on-accent")}
            >
              <Icon name="angle-right" label="Next page" />
            </Link>
          ) : (
            <span
              className={cn(pill, "border-hairline bg-surface text-disabled")}
              aria-hidden="true"
            >
              <Icon name="angle-right" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}

/** Page numbers to show: first, last, and a window around the current page, with gaps as null. */
export function pageWindow(page: number, total: number): Array<number | null> {
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: Array<number | null> = [];
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && p - prev > 1) out.push(null);
    out.push(p);
  });
  return out;
}
