import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { ArchiveHeader } from "@/components/archive/ArchiveHeader";
import { LoadMoreTagPosts } from "@/components/archive/LoadMoreTagPosts";
import { RelatedTags } from "@/components/archive/RelatedTags";
import { SortControl } from "@/components/archive/SortControl";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { HotTopics } from "@/components/home/HotTopics";
import { Container } from "@/components/layout/Container";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatLongDate, toIsoString } from "@/lib/dates";
import { firstParam, pageParam, slugParam } from "@/lib/params";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadMoreTagPosts } from "@/server/actions/listing-actions";
import { listTagPage } from "@/server/queries/posts";
import { getTagBySlug, listRelatedTags, listTopicsForTag } from "@/server/queries/taxonomy";
import {
  listingCanonical,
  listingHref,
  listingNoindex,
  parseSort,
  totalPages,
} from "@/server/services/listing";
import { PAGE_SIZES } from "@/server/services/page-sizes";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Unknown or empty tags and out-of-range pages are 404 (research R-29); the proxy decides first. */
async function resolve(props: Props) {
  const [{ slug }, search] = await Promise.all([props.params, props.searchParams]);
  const parsedSlug = slugParam.safeParse(slug);
  const rawPage = firstParam(search.page);
  const parsedPage = pageParam.safeParse(rawPage);
  if (!parsedSlug.success || !parsedPage.success) notFound();
  const sort = parseSort(search.sort);
  const path = `/tag/${parsedSlug.data}`;
  if (rawPage === "1") permanentRedirect(listingHref(path, { sort }));
  const tag = await getTagBySlug(parsedSlug.data);
  if (!tag) notFound();
  const pages = totalPages(tag.publicCount, PAGE_SIZES.tag);
  if (parsedPage.data > pages) notFound();
  return { tag, page: parsedPage.data, pages, sort, path };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { tag, page, sort, path } = await resolve(props);
  const state = { sort, page };
  return buildPageMetadata({
    title: page > 1 ? `${tag.name} — Page ${page}` : `${tag.name} news`,
    description: `Stories tagged ${tag.name} on Towncrier: ${tag.publicCount} articles, newest first.`,
    path: listingCanonical(path, state),
    noindex: listingNoindex(state),
  });
}

/** Tag page (FR-018): header with sort and related tags, story grid with Load more, hot topics. */
export default async function TagPage(props: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const { tag, page, pages, sort, path } = await resolve(props);
  const [posts, related, topics, nonce] = await Promise.all([
    listTagPage(tag.id, sort, page, PAGE_SIZES.tag),
    listRelatedTags(tag.id),
    listTopicsForTag(tag.id),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const nextPage = page < pages ? page + 1 : null;
  const shown = Math.min(page * PAGE_SIZES.tag, tag.publicCount);

  return (
    <>
      <JsonLd
        nonce={nonce}
        data={[
          collectionPageJsonLd({
            name: tag.name,
            description: `Stories tagged ${tag.name}`,
            path,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: tag.name, path },
          ]),
        ]}
      />
      <ArchiveHeader
        tone="soft"
        crumbs={[{ name: "Home", href: "/" }, { name: tag.name }]}
        eyebrow="Tag"
        title={
          <>
            <span aria-hidden="true" className="text-accent">
              #
            </span>
            {tag.name}
            {page > 1 ? <span className="sr-only">{`, page ${page}`}</span> : null}
          </>
        }
        meta={
          <>
            <span className="type-meta-author text-heading">
              {tag.publicCount} {tag.publicCount === 1 ? "post" : "posts"}
            </span>
            {tag.latestPublishedAt ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Latest{" "}
                  <time dateTime={toIsoString(tag.latestPublishedAt)}>
                    {formatLongDate(tag.latestPublishedAt)}
                  </time>
                </span>
              </>
            ) : null}
          </>
        }
        actions={<SortControl path={path} current={sort} />}
      >
        <RelatedTags tags={related} />
      </ArchiveHeader>
      <Container className="py-30">
        {/* Constitution §5.4: tag pages use the main column plus right sidebar. */}
        <SidebarLayout
          sidebar={
            topics.length ? (
              <section aria-labelledby="tag-topics-heading">
                <SectionHeading id="tag-topics-heading">Part of these hot topics</SectionHeading>
                <HotTopics topics={topics} layout="stack" />
              </section>
            ) : undefined
          }
        >
          <section aria-label={`Stories tagged ${tag.name}`}>
            <div className="grid gap-x-30 gap-y-40 md:grid-cols-2">
              {posts.map((post, index) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="lg"
                  headingLevel="h2"
                  priority={index === 0}
                />
              ))}
            </div>
            <LoadMoreTagPosts
              // Remount when the sort or page changes so appended batches never mix orders.
              key={`${sort}-${page}`}
              slug={tag.slug}
              sort={sort}
              nextPage={nextPage}
              nextHref={nextPage ? listingHref(path, { sort, page: nextPage }) : null}
              shown={shown}
              total={tag.publicCount}
              pageSize={PAGE_SIZES.tag}
              action={loadMoreTagPosts}
            />
          </section>
        </SidebarLayout>
      </Container>
    </>
  );
}
