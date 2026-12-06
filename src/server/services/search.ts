import "server-only";
import { z } from "zod";
import { pageParam, slugParam } from "@/lib/params";
import { findTagName, findTopicName, searchPosts } from "@/server/queries/search";
import type { PostSummary } from "@/server/queries/posts";
import { isWithinLimit } from "./rate-limit";

export const MAX_QUERY_LENGTH = 100;

/**
 * Search input (data-model.md § Validation schemas › searchParams). Never rejects: `q` is
 * trimmed and truncated to 100 characters; invalid tag/topic/page values are ignored.
 */
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

export const searchParamsSchema = z.object({
  q: z.preprocess(
    first,
    z
      .string()
      .optional()
      .catch(undefined)
      .transform((v) => {
        const trimmed = v?.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH).trim();
        return trimmed ? trimmed : undefined;
      }),
  ),
  tag: z.preprocess(first, slugParam.optional().catch(undefined)),
  topic: z.preprocess(first, slugParam.optional().catch(undefined)),
  /** Limits results to one category (the category page sidebar search, feature 002 FR-014). */
  category: z.preprocess(first, slugParam.optional().catch(undefined)),
  page: z.preprocess(first, pageParam.catch(1)),
});

export type SearchParams = z.infer<typeof searchParamsSchema>;

export type SearchOutcome =
  | { kind: "empty"; params: SearchParams }
  | { kind: "rate-limited"; params: SearchParams }
  | {
      kind: "results";
      params: SearchParams;
      heading: string;
      results: PostSummary[];
      total: number;
      totalPages: number;
    };

/** Runs a search for one visitor (rate-limited per ip hash, research.md R-06). */
export async function runSearch(
  raw: Record<string, unknown>,
  ipHash: string,
): Promise<SearchOutcome> {
  const params = searchParamsSchema.parse(raw);
  if (!params.q && !params.tag && !params.topic) return { kind: "empty", params };
  if (!(await isWithinLimit("search", ipHash))) return { kind: "rate-limited", params };

  const [tagName, topicName, { results, total }] = await Promise.all([
    params.tag ? findTagName(params.tag) : Promise.resolve(null),
    params.topic ? findTopicName(params.topic) : Promise.resolve(null),
    searchPosts({
      q: params.q,
      tagSlug: params.tag,
      topicSlug: params.topic,
      categorySlug: params.category,
      page: params.page,
    }),
  ]);
  return {
    kind: "results",
    params,
    heading: searchHeading(params.q, tagName, topicName),
    results,
    total,
    totalPages: Math.max(1, Math.ceil(total / 12)),
  };
}

export function searchHeading(
  q: string | undefined,
  tagName: string | null,
  topicName: string | null,
): string {
  if (q) return `Results for “${q}”`;
  if (tagName) return `Articles tagged ${tagName}`;
  if (topicName) return `Articles in topic ${topicName}`;
  return "Search results";
}
