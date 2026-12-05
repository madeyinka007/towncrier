/**
 * Page sizes shared by pages, the proxy route gate and the sitemap (research.md R-29, R-31).
 * One definition so a page and its 404 decision can never disagree.
 */
export const PAGE_SIZES = {
  category: 12,
  topic: 12,
  author: 12,
  tag: 9,
  /** Homepage "Latest news" list. */
  home: 6,
} as const;

/** Stories in the homepage top grid (lead + 5-item list + 2 side cards), excluded from Latest news. */
export const HOME_TOP_GRID_SIZE = 8;

export type ListingKind = keyof typeof PAGE_SIZES;
