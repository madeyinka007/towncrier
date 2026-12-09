import "server-only";
import { notInArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { posts } from "@/server/db/schema";
import {
  countPublicPostsWhere,
  findFeaturedPosts,
  findLatestPosts,
  findPublicPostsPage,
  findTrendingPosts,
  inCategory,
  type PostSummary,
} from "@/server/queries/posts";
import { findSiteSettings } from "@/server/queries/settings";
import {
  findHotTopics,
  findTopTags,
  type TermWithCount,
  type TopicView,
} from "@/server/queries/taxonomy";
import { HOME_PINNED_COUNT, HOME_WHATS_NEW_SIZE, PAGE_SIZES } from "./page-sizes";
import { totalPages } from "./listing";

/**
 * Homepage block assembly (research.md R-31, FR-005). The pure `assembleHomepage` decides which
 * story goes where and removes duplicates in reading order; `getHomepage` loads its inputs in
 * one cached unit (constitution §4.3: homepage `minutes`).
 */
export const TICKER_SIZE = 8;
export const TOP_LIST_SIZE = 5;
export const SIDE_CARD_COUNT = 2;
export const TRENDING_TILES = 4;
export const MOST_READ_SIZE = 5;
/** Feature 003 FR-026: the Picture News slider shows the 10 newest posts of its category. */
export const PICTURE_NEWS_SIZE = 10;
export const COMMUNITY_SIZE = 4;
export const TAG_CLOUD_SIZE = 20;
const TRENDING_FETCH = TRENDING_TILES + MOST_READ_SIZE;

export interface HomepageInputs {
  newest: PostSummary[];
  featured: PostSummary[];
  trending: PostSummary[];
}

export interface HomepageBlocks {
  ticker: PostSummary[];
  lead: PostSummary | null;
  topList: PostSummary[];
  sideCards: PostSummary[];
  trending: PostSummary[];
  whatsNew: PostSummary[];
  mostRead: PostSummary[];
  /** Ids shown above "Latest news" (top grid + What's new), excluded from its pages. */
  pinnedIds: string[];
}

function take(source: PostSummary[], count: number, used: Set<string>): PostSummary[] {
  const picked: PostSummary[] = [];
  for (const post of source) {
    if (picked.length >= count) break;
    if (used.has(post.id)) continue;
    used.add(post.id);
    picked.push(post);
  }
  return picked;
}

export function assembleHomepage({ newest, featured, trending }: HomepageInputs): HomepageBlocks {
  const used = new Set<string>();
  // Feature 003 FR-023 / clarification Q2: the lead is the newest featured story (else the newest
  // story); everything else in the first layer is the newest stories.
  const lead = take(featured.length ? featured : newest, 1, used)[0] ?? null;
  const sideCards = take(newest, SIDE_CARD_COUNT, used);
  const topList = take(newest, TOP_LIST_SIZE, used);
  const whatsNew = take(newest, HOME_WHATS_NEW_SIZE, used);
  const pinnedIds = [...used];

  // Trending tiles take the top of the 7-day ranking; Most read continues it (positions 5–9) so
  // the two blocks don't repeat, falling back to positions 1–5 when the ranking is short.
  const trendingTiles = trending.slice(0, TRENDING_TILES);
  const mostRead =
    trending.length >= TRENDING_FETCH
      ? trending.slice(TRENDING_TILES, TRENDING_FETCH)
      : trending.slice(0, MOST_READ_SIZE);

  return {
    ticker: newest.slice(0, TICKER_SIZE),
    lead,
    topList,
    sideCards,
    trending: trendingTiles,
    whatsNew,
    mostRead,
    pinnedIds,
  };
}

export interface Homepage extends HomepageBlocks {
  latest: PostSummary[];
  latestPage: number;
  latestTotalPages: number;
  community: { name: string; slug: string; posts: PostSummary[] } | null;
  /** Feature 003 FR-025/026: newest posts of the settings-chosen category; null hides it. */
  pictureNews: { name: string; slug: string; posts: PostSummary[] } | null;
  tags: TermWithCount[];
  hotTopics: TopicView[];
}

/** Everything the homepage shows for Latest news page `page`, in one cached unit. */
export async function getHomepage(page: number): Promise<Homepage> {
  "use cache";
  cacheLife("minutes");
  cacheTag("posts", "trending", "topics", "tags", "settings");
  // Enough newest stories to fill the ticker, top grid and What's new without a second query.
  const newestNeeded = Math.max(TICKER_SIZE, HOME_PINNED_COUNT + SIDE_CARD_COUNT + 1);
  const [newest, featured, trending, settings, tags, hotTopics] = await Promise.all([
    findLatestPosts(newestNeeded),
    findFeaturedPosts(1),
    findTrendingPosts(TRENDING_FETCH),
    findSiteSettings(),
    findTopTags(TAG_CLOUD_SIZE),
    findHotTopics(3),
  ]);
  const blocks = assembleHomepage({ newest, featured, trending });
  const exclude = blocks.pinnedIds.length ? notInArray(posts.id, blocks.pinnedIds) : undefined;
  const pictureCategory = settings.pictureNewsCategory;
  const [latest, listedTotal, communityPosts, picturePosts] = await Promise.all([
    findPublicPostsPage({ where: exclude, page, pageSize: PAGE_SIZES.home }),
    countPublicPostsWhere(exclude),
    settings.communityCategory
      ? findPublicPostsPage({
          where: inCategory(settings.communityCategory.id),
          page: 1,
          pageSize: COMMUNITY_SIZE,
        })
      : Promise.resolve([]),
    // Not de-duplicated against other blocks (spec US7 scenario 4).
    pictureCategory
      ? findPublicPostsPage({
          where: inCategory(pictureCategory.id),
          page: 1,
          pageSize: PICTURE_NEWS_SIZE,
        })
      : Promise.resolve([]),
  ]);
  return {
    ...blocks,
    latest,
    latestPage: page,
    latestTotalPages: totalPages(listedTotal, PAGE_SIZES.home),
    community:
      settings.communityCategory && communityPosts.length
        ? { ...settings.communityCategory, posts: communityPosts }
        : null,
    pictureNews:
      pictureCategory && picturePosts.length ? { ...pictureCategory, posts: picturePosts } : null,
    tags,
    hotTopics,
  };
}
