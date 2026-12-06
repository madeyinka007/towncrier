import { Chip } from "@/components/ui/Chip";
import {
  LISTING_SORTS,
  listingHref,
  SORT_LABELS,
  type ListingSort,
} from "@/server/services/listing";

/**
 * Newest / Most read / Oldest as plain links (research.md R-29, R-30). The chosen order is kept
 * in the address; changing it returns to page 1. Non-default orders are `noindex` duplicates.
 */
export function SortControl({
  path,
  current,
  filter,
  label = "Sort by",
}: {
  path: string;
  current: ListingSort;
  filter?: Record<string, string | null | undefined>;
  label?: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-8">
      <span className="type-caption text-meta">{label}</span>
      {LISTING_SORTS.map((sort) => (
        <Chip
          key={sort}
          href={listingHref(path, { sort, filter })}
          current={sort === current}
          rel="nofollow"
        >
          {SORT_LABELS[sort]}
        </Chip>
      ))}
    </nav>
  );
}
