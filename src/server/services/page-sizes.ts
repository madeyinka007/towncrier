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

/** Homepage top grid: lead story, a 5-item list and 2 side cards (research.md R-31). */
export const HOME_TOP_GRID_SIZE = 8;
/** "What's new" cards, the next-newest stories after the top grid. */
export const HOME_WHATS_NEW_SIZE = 4;
/** Stories pinned above "Latest news" (top grid + What's new); Latest news lists the rest. */
export const HOME_PINNED_COUNT = HOME_TOP_GRID_SIZE + HOME_WHATS_NEW_SIZE;

export type ListingKind = keyof typeof PAGE_SIZES;
