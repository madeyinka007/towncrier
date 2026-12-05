import Link from "next/link";
import { Icon } from "@/components/ui/icons/Icon";
import { cn } from "@/lib/cn";

export interface Crumb {
  name: string;
  href?: string;
}

/** Visible breadcrumb; mirrors the BreadcrumbList JSON-LD (constitution §9.3). */
/** `colour` overrides the default meta grey, e.g. on pale backgrounds where it lacks contrast. */
export function Breadcrumbs({ items, colour }: { items: Crumb[]; colour?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("type-meta mb-16", colour ?? "text-meta")}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-6 p-0">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.name}-${index}`} className="flex items-center gap-6">
              {item.href && !last ? (
                <Link href={item.href} className="touch-target relative hover:text-heading">
                  {item.name}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined}>{item.name}</span>
              )}
              {!last ? <Icon name="angle-right" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
