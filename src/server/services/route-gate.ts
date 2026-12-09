import "server-only";
import { logger } from "@/lib/logger";
import { isValidSlug } from "@/lib/slug";
import {
  listArticleStates,
  listAuthorPublicCounts,
  listCategoryPublicCounts,
  listRedirects,
  listTagPublicCounts,
  listTopicPublicCounts,
  type ArticleState,
} from "@/server/queries/route-gate";
import { listTermRedirects } from "@/server/queries/term-redirects";
import { HOME_PINNED_COUNT, PAGE_SIZES } from "./page-sizes";

/**
 * Decides HTTP status for article and category URLs BEFORE rendering (research.md R-17).
 * With Cache Components the response starts streaming with 200 before a page can call
 * notFound(), so 404/410/308 must be decided in the proxy (constitution §4.4, §7.2, §9.2, §9.5).
 *
 * The snapshot refreshes every minute, and at most every 10 seconds when a URL is unknown, so
 * new posts appear within seconds and status changes made on /manage (publish, unpublish,
 * archive) reach readers within the one-minute rule of feature 003 FR-015 (research.md R-15).
 */
export const CATEGORY_PAGE_SIZE = PAGE_SIZES.category;
const TTL_MS = 60 * 1000;
const MISS_REFRESH_MS = 10 * 1000;

interface Snapshot {
  articles: Map<string, ArticleState>;
  redirects: Map<string, string>;
  categories: Map<string, number>;
  topics: Map<string, number>;
  tags: Map<string, number>;
  authors: Map<string, number>;
  /** Feature 003: retired archive slugs per kind (research.md R-10). */
  termRedirects: Map<string, string>;
  loadedAt: number;
}

let snapshot: Snapshot | null = null;
let inflight: Promise<Snapshot | null> | null = null;

async function load(): Promise<Snapshot | null> {
  try {
    const [articles, redirects, cats, topicCounts, tagCounts, authorCounts, terms] =
      await Promise.all([
        listArticleStates(),
        listRedirects(),
        listCategoryPublicCounts(),
        listTopicPublicCounts(),
        listTagPublicCounts(),
        listAuthorPublicCounts(),
        listTermRedirects(),
      ]);
    const toMap = (rows: Array<{ slug: string; publicCount: number }>) =>
      new Map(rows.map((c) => [c.slug, c.publicCount]));
    snapshot = {
      articles: new Map(articles.map((a) => [a.slug, a])),
      redirects: new Map(redirects.map((r) => [r.fromSlug, r.toSlug])),
      categories: toMap(cats),
      topics: toMap(topicCounts),
      tags: toMap(tagCounts),
      authors: toMap(authorCounts),
      termRedirects: new Map(terms.map((r) => [`${r.kind}:${r.fromSlug}`, r.toSlug])),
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
  | { kind: "redirect"; location: string; keepQuery?: true };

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

/** `?page=` check shared by every paginated route: malformed → 404, `1` → 308 to the bare URL. */
function checkRawPage(rawPage: string | null, bareLocation: string): GateDecision | number {
  if (rawPage === null) return 1;
  if (!/^\d{1,5}$/.test(rawPage)) return { kind: "not-found" };
  const page = Number(rawPage);
  if (page < 1) return { kind: "not-found" };
  if (page === 1) return { kind: "redirect", location: bareLocation };
  return page;
}

type TermMap = "categories" | "topics" | "tags" | "authors";
const KIND: Record<TermMap, string> = {
  categories: "category",
  topics: "topic",
  tags: "tag",
  authors: "author",
};

async function gateListing(
  map: TermMap,
  basePath: string,
  pageSize: number,
  slug: string,
  rawPage: string | null,
): Promise<GateDecision> {
  if (!isValidSlug(slug)) return { kind: "not-found" };
  const page = checkRawPage(rawPage, `${basePath}/${slug}`);
  if (typeof page !== "number") return page;
  let snap = await current();
  if (snap && !snap[map].has(slug)) snap = await current(MISS_REFRESH_MS);
  if (!snap) return { kind: "pass" };
  const total = snap[map].get(slug);
  if (total === undefined) {
    // A renamed or merged term: 308 to its current slug, keeping ?page and ?sort (R-10).
    const target = snap.termRedirects.get(`${KIND[map]}:${slug}`);
    if (target && snap[map].has(target)) {
      return { kind: "redirect", location: `${basePath}/${target}`, keepQuery: true };
    }
    return { kind: "not-found" };
  }
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (page > lastPage) return { kind: "not-found" };
  return { kind: "pass" };
}

export const gateCategory = (slug: string, rawPage: string | null) =>
  gateListing("categories", "/category", PAGE_SIZES.category, slug, rawPage);

/** Topic, tag and author pages: unknown or empty terms and out-of-range pages are 404 (R-29). */
export const gateTopic = (slug: string, rawPage: string | null) =>
  gateListing("topics", "/topic", PAGE_SIZES.topic, slug, rawPage);
export const gateTag = (slug: string, rawPage: string | null) =>
  gateListing("tags", "/tag", PAGE_SIZES.tag, slug, rawPage);
export const gateAuthor = (slug: string, rawPage: string | null) =>
  gateListing("authors", "/author", PAGE_SIZES.author, slug, rawPage);

/** Homepage "Latest news" pages (`/?page=N`), which exclude the pinned stories (research.md R-31). */
export async function gateHome(rawPage: string | null, now = Date.now()): Promise<GateDecision> {
  const page = checkRawPage(rawPage, "/");
  if (typeof page !== "number") return page;
  if (page === 1) return { kind: "pass" };
  const snap = await current();
  if (!snap) return { kind: "pass" };
  let publicCount = 0;
  for (const article of snap.articles.values()) if (isPublic(article, now)) publicCount += 1;
  const listed = Math.max(0, publicCount - HOME_PINNED_COUNT);
  const lastPage = Math.max(1, Math.ceil(listed / PAGE_SIZES.home));
  return page > lastPage ? { kind: "not-found" } : { kind: "pass" };
}
