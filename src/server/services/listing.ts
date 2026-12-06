import { firstParam, slugParam } from "@/lib/params";

/**
 * Sort, filter and canonical rules for paginated listings: category, topic, tag and author pages
 * (research.md R-29, constitution §9.2). Pure, so pages, the sitemap and tests share one rule set.
 */
export const LISTING_SORTS = ["newest", "most-read", "oldest"] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];

export const SORT_LABELS: Record<ListingSort, string> = {
  newest: "Newest",
  "most-read": "Most read",
  oldest: "Oldest",
};

/** Unknown or missing values fall back to `newest`; the canonical tag handles SEO. */
export function parseSort(raw: string | string[] | undefined): ListingSort {
  const value = firstParam(raw);
  return (LISTING_SORTS as readonly string[]).includes(value ?? "")
    ? (value as ListingSort)
    : "newest";
}

/** A category filter slug (author pages); invalid values are ignored. */
export function parseFilterSlug(raw: string | string[] | undefined): string | null {
  const parsed = slugParam.safeParse(firstParam(raw));
  return parsed.success ? parsed.data : null;
}

export interface ListingState {
  sort?: ListingSort;
  page?: number;
  /** Extra filter params kept in links, e.g. `{ category: "<category-slug>" }`. */
  filter?: Record<string, string | null | undefined>;
}

/** Builds a listing URL, omitting defaults: no `sort=newest`, no `page=1`. */
export function listingHref(path: string, state: ListingState = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state.filter ?? {})) {
    if (value) params.set(key, value);
  }
  if (state.sort && state.sort !== "newest") params.set("sort", state.sort);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** True when the view is a duplicate ordering or filtering of the canonical listing. */
export function isVariantView(state: ListingState): boolean {
  return (
    (state.sort !== undefined && state.sort !== "newest") ||
    Object.values(state.filter ?? {}).some(Boolean)
  );
}

/**
 * Canonical URL: the newest, unfiltered listing for the same page. Variant views (other sorts,
 * filters) point there and are `noindex, follow`; the canonical view points to itself.
 */
export function listingCanonical(path: string, state: ListingState = {}): string {
  return listingHref(path, { page: state.page });
}

export function listingNoindex(state: ListingState = {}): boolean {
  return isVariantView(state);
}

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
