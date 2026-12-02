import Link from "next/link";
import { Icon } from "@/components/ui/icons/Icon";

export interface Crumb {
  name: string;
  href?: string;
}

/** Visible breadcrumb; mirrors the BreadcrumbList JSON-LD (constitution §9.3). */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="type-meta mb-16 text-meta">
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
