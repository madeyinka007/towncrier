import "server-only";
import { logger } from "@/lib/logger";
import { isValidSlug } from "@/lib/slug";
import {
  listArticleStates,
  listCategoryPublicCounts,
  listRedirects,
  type ArticleState,
} from "@/server/queries/route-gate";

/**
 * Decides HTTP status for article and category URLs BEFORE rendering (research.md R-17).
 * With Cache Components the response starts streaming with 200 before a page can call
 * notFound(), so 404/410/308 must be decided in the proxy (constitution §4.4, §7.2, §9.2, §9.5).
 *
 * The snapshot refreshes every 5 minutes, and at most every 30 seconds when a URL is unknown,
 * so new posts appear within seconds and visibility changes within the 15-minute rule.
 */
export const CATEGORY_PAGE_SIZE = 12;
const TTL_MS = 5 * 60 * 1000;
const MISS_REFRESH_MS = 30 * 1000;

interface Snapshot {
  articles: Map<string, ArticleState>;
  redirects: Map<string, string>;
  categories: Map<string, number>;
  loadedAt: number;
}

let snapshot: Snapshot | null = null;
let inflight: Promise<Snapshot | null> | null = null;

async function load(): Promise<Snapshot | null> {
  try {
    const [articles, redirects, cats] = await Promise.all([
      listArticleStates(),
      listRedirects(),
      listCategoryPublicCounts(),
    ]);
    snapshot = {
      articles: new Map(articles.map((a) => [a.slug, a])),
      redirects: new Map(redirects.map((r) => [r.fromSlug, r.toSlug])),
      categories: new Map(cats.map((c) => [c.slug, c.publicCount])),
      loadedAt: Date.now(),
    };
    return snapshot;
  } catch (error) {
    logger.warn("Route gate refresh failed; serving from the previous snapshot", { error });
    return snapshot;
  } finally {
    inflight = null;
  }
}

async function current(forceIfOlderThan = TTL_MS): Promise<Snapshot | null> {
  if (!snapshot || Date.now() - snapshot.loadedAt > forceIfOlderThan) {
    inflight ??= load();
    return inflight;
  }
  return snapshot;
}

/** Test hook: forget the snapshot. */
export function resetRouteGate(): void {
  snapshot = null;
}

export type GateDecision =
  | { kind: "pass" }
  | { kind: "not-found" }
  | { kind: "gone" }
  | { kind: "redirect"; location: string };

const isPublic = (a: ArticleState | undefined, now: number) =>
  a?.status === "published" && a.publishedAt !== null && a.publishedAt.getTime() <= now;

export async function gateArticle(slug: string, now = Date.now()): Promise<GateDecision> {
  if (!isValidSlug(slug)) return { kind: "not-found" };
  let snap = await current();
  // Unknown slug: maybe just published — refresh, throttled.
  if (snap && !snap.articles.has(slug) && !snap.redirects.has(slug)) {
    snap = await current(MISS_REFRESH_MS);
  }
  if (!snap) return { kind: "pass" }; // DB unavailable: let the page decide.
  const article = snap.articles.get(slug);
  if (article?.status === "archived") return { kind: "gone" };
  if (isPublic(article, now)) return { kind: "pass" };
  const target = snap.redirects.get(slug);
  if (target && isPublic(snap.articles.get(target), now)) {
    return { kind: "redirect", location: `/article/${target}` };
  }
  return { kind: "not-found" };
}

export async function gateCategory(slug: string, rawPage: string | null): Promise<GateDecision> {
  if (!isValidSlug(slug)) return { kind: "not-found" };
  if (rawPage !== null) {
    if (!/^\d{1,5}$/.test(rawPage)) return { kind: "not-found" };
    const page = Number(rawPage);
    if (page < 1) return { kind: "not-found" };
    if (page === 1) return { kind: "redirect", location: `/category/${slug}` };
  }
  let snap = await current();
  if (snap && !snap.categories.has(slug)) snap = await current(MISS_REFRESH_MS);
  if (!snap) return { kind: "pass" };
  const total = snap.categories.get(slug);
  if (total === undefined) return { kind: "not-found" };
  const page = rawPage === null ? 1 : Number(rawPage);
  const lastPage = Math.max(1, Math.ceil(total / CATEGORY_PAGE_SIZE));
  if (page > lastPage) return { kind: "not-found" };
  return { kind: "pass" };
}
