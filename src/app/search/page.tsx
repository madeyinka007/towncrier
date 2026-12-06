import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import Link from "next/link";
import { PostCard } from "@/components/article/PostCard";
import { SearchTracker } from "@/components/analytics/SearchTracker";
import { Container } from "@/components/layout/Container";
import { SearchForm } from "@/components/layout/SearchForm";
import { Pagination } from "@/components/ui/Pagination";
import { env } from "@/config/env";
import { ipHashFrom } from "@/lib/ip-hash";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { listNavCategories } from "@/server/queries/categories";
import { runSearch, type SearchParams } from "@/server/services/search";
import { USER_MESSAGES } from "@/server/services/errors";

/** Search results render on the server from the URL, so results are shareable (§8.1). Never indexed. */
export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Search",
    description: "Search Towncrier articles.",
    path: "/search",
    noindex: true,
  }),
  alternates: undefined,
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function hrefFor(params: SearchParams) {
  return (page: number) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.tag) qs.set("tag", params.tag);
    if (params.topic) qs.set("topic", params.topic);
    if (params.category) qs.set("category", params.category);
    if (page > 1) qs.set("page", String(page));
    const s = qs.toString();
    return s ? `/search?${s}` : "/search";
  };
}

export default async function SearchPage({ searchParams }: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const [raw, requestHeaders] = await Promise.all([searchParams, headers()]);
  const ipHash = ipHashFrom(
    requestHeaders,
    env.TRUSTED_PROXY_HEADER,
    env.IP_HASH_SECRET,
    env.TRUSTED_PROXY_HOPS,
  );
  const outcome = await runSearch(raw, ipHash);

  return (
    <Container className="py-30">
      <h1 className="type-article-title m-0 mb-20 text-heading">
        {outcome.kind === "results" ? outcome.heading : "Search"}
      </h1>
      <div className="mb-30 max-w-content lg:w-2/3">
        <SearchForm defaultValue={outcome.params.q ?? ""} />
        {outcome.params.category ? (
          <p className="type-small m-0 mt-8 text-body">
            Showing results from one category.{" "}
            <Link
              href={`/search?q=${encodeURIComponent(outcome.params.q ?? "")}`}
              className="text-accent underline"
            >
              Search all categories
            </Link>
          </p>
        ) : null}
      </div>

      {outcome.kind === "empty" ? <BrowseCategories /> : null}

      {outcome.kind === "rate-limited" ? (
        <p role="status" className="type-body-lg m-0 text-body">
          {USER_MESSAGES.RATE_LIMITED}
        </p>
      ) : null}

      {outcome.kind === "results" ? <SearchTracker term={outcome.params.q} /> : null}
      {outcome.kind === "results" ? (
        <section aria-label="Search results" aria-live="polite">
          <p className="type-meta m-0 mb-20 text-meta">
            {outcome.total} {outcome.total === 1 ? "article" : "articles"}
          </p>
          {outcome.results.length ? (
            <div className="grid gap-30 md:grid-cols-2 lg:grid-cols-3">
              {outcome.results.map((post) => (
                <PostCard key={post.id} post={post} headingLevel="h2" />
              ))}
            </div>
          ) : (
            <p className="type-body-lg m-0 text-body">
              {outcome.params.q
                ? `No articles matched “${outcome.params.q}”. Try different or fewer words.`
                : "No articles found. Try a different tag or topic, or search by keyword."}
            </p>
          )}
          <Pagination
            page={outcome.params.page}
            totalPages={outcome.totalPages}
            hrefFor={hrefFor(outcome.params)}
            label="Search result pages"
          />
        </section>
      ) : null}
    </Container>
  );
}

async function BrowseCategories() {
  const categories = await listNavCategories();
  return (
    <section aria-labelledby="browse-heading">
      <h2 id="browse-heading" className="type-section-title m-0 mb-12 text-heading">
        Browse categories
      </h2>
      <ul className="m-0 flex list-none flex-wrap gap-12 p-0">
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={`/category/${c.slug}`}
              className="type-menu inline-flex min-h-touch items-center text-meta hover:text-heading"
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
