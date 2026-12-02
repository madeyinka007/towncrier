import Link from "next/link";
import { cn } from "@/lib/cn";

interface CategoryTagProps {
  href: string;
  children: string;
  className?: string;
}

/**
 * Uppercase pill for a category or tag (Locapitol CategoryTag). Every category uses the same
 * accent; the site never colour-codes categories.
 */
export function CategoryTag({ href, children, className }: CategoryTagProps) {
  return (
    <Link
      href={href}
      className={cn(
        // Positioned for the touch-target hit area unless the caller positions it.
        !className?.includes("absolute") && "relative",
        "touch-target type-category inline-block rounded-pill border border-accent-border bg-accent px-8 py-2 text-on-accent transition-shadow duration-base hover:shadow-press",
        className,
      )}
    >
      {children}
    </Link>
  );
}
