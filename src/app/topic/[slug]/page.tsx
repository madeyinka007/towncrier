import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { ArchiveHeader } from "@/components/archive/ArchiveHeader";
import { SortControl } from "@/components/archive/SortControl";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { FollowButton } from "@/components/engagement/FollowButton";
import { TipPanel } from "@/components/engagement/TipPanel";
import { HotTopics } from "@/components/home/HotTopics";
import { TagCloud } from "@/components/home/TagCloud";
import { Container } from "@/components/layout/Container";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { Pagination } from "@/components/ui/Pagination";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatLongDate, toIsoString } from "@/lib/dates";
import { firstParam, pageParam, slugParam } from "@/lib/params";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata, firstNonEmpty } from "@/lib/seo/metadata";
import type { TipNotice } from "@/server/actions/tip-actions";
import { listTopicKeyStories, listTopicPage } from "@/server/queries/posts";
import { getTopicBySlug, listHotTopics, listTagsInTopic } from "@/server/queries/taxonomy";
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

const TIP_NOTICES: TipNotice[] = ["sent", "invalid", "rate-limited", "error"];
const KEY_STORY_COUNT = 3;

/** Unknown or empty topics and out-of-range pages are 404 (research R-29); the proxy decides first. */
async function resolve(props: Props) {
  const [{ slug }, search] = await Promise.all([props.params, props.searchParams]);
  const parsedSlug = slugParam.safeParse(slug);
  const rawPage = firstParam(search.page);
  const parsedPage = pageParam.safeParse(rawPage);
  if (!parsedSlug.success || !parsedPage.success) notFound();
  const sort = parseSort(search.sort);
  const path = `/topic/${parsedSlug.data}`;
  if (rawPage === "1") permanentRedirect(listingHref(path, { sort }));
  const topic = await getTopicBySlug(parsedSlug.data);
  if (!topic) notFound();
  const pages = totalPages(topic.publicCount, PAGE_SIZES.topic);
  if (parsedPage.data > pages) notFound();
  return { topic, page: parsedPage.data, pages, sort, path, search };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { topic, page, sort, path } = await resolve(props);
  const state = { sort, page };
  return buildPageMetadata({
    title: page > 1 ? `${topic.name} — Page ${page}` : topic.name,
    description: firstNonEmpty(
      topic.description,
      `${topic.name}: news and analysis from Towncrier.`,
    ),
    path: listingCanonical(path, state),
    noindex: listingNoindex(state),
  });
}

/** Topic page (FR-016): header, key stories, sortable stories, hot topics, tags and a tip panel. */
export default async function TopicPage(props: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const { topic, page, pages, sort, path, search } = await resolve(props);
  const [keyStories, posts, otherTopics, tags, nonce] = await Promise.all([
    listTopicKeyStories(topic.id, topic.keyPostId, KEY_STORY_COUNT),
    listTopicPage(topic.id, sort, page, PAGE_SIZES.topic),
    listHotTopics(2, topic.id),
    listTagsInTopic(topic.id),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const showKeyStories = page === 1 && sort === "newest";
  const [key, ...sideKeys] = showKeyStories ? keyStories : [];
  const tipNotice = TIP_NOTICES.find((n) => n === firstParam(search.tip));
  const shownFrom = (page - 1) * PAGE_SIZES.topic + 1;

  return (
    <>
      <JsonLd
        nonce={nonce}
        data={[
          collectionPageJsonLd({
            name: topic.name,
            description: firstNonEmpty(topic.description, topic.name),
            path,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: topic.name, path },
          ]),
        ]}
      />
      <ArchiveHeader
        crumbs={[{ name: "Home", href: "/" }, { name: topic.name }]}
        eyebrow="Topic"
        title={
          <>
            {topic.name}
            {page > 1 ? <span className="sr-only">{`, page ${page}`}</span> : null}
          </>
        }
        description={topic.description}
        meta={
          <>
            <span className="type-meta-author text-heading">
              {topic.publicCount} {topic.publicCount === 1 ? "post" : "posts"}
            </span>
            {topic.lastUpdated ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Updated{" "}
                  <time dateTime={toIsoString(topic.lastUpdated)}>
                    {formatLongDate(topic.lastUpdated)}
                  </time>
                </span>
              </>
            ) : null}
          </>
        }
        actions={
          <FollowButton target={{ type: "topic", id: topic.id }} label="Follow topic" next={path} />
        }
      />
      <Container className="flex flex-col gap-40 py-30">
        {key ? (
          <section aria-labelledby="key-stories-heading">
            <SectionHeading id="key-stories-heading">Key stories</SectionHeading>
            <div className="grid gap-30 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <PostCard post={key} variant="lg" priority headingLevel="h3" />
              {sideKeys.length ? (
                <div className="flex flex-col gap-24">
                  {sideKeys.map((post) => (
                    <PostCard key={post.id} post={post} variant="sm" showExcerpt={false} />
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
        <SidebarLayout
          sidebar={
            <>
              {otherTopics.length ? (
                <section aria-labelledby="other-topics-heading">
                  <SectionHeading id="other-topics-heading">Other hot topics</SectionHeading>
                  <HotTopics topics={otherTopics} layout="stack" />
                </section>
              ) : null}
              {tags.length ? (
                <section aria-labelledby="topic-tags-heading">
                  <SectionHeading id="topic-tags-heading">Tags in this topic</SectionHeading>
                  <TagCloud tags={tags} label={`Tags in ${topic.name}`} />
                </section>
              ) : null}
              <TipPanel variant="topic" name={topic.name} source={path} notice={tipNotice} />
            </>
          }
        >
          <section aria-labelledby="topic-stories-heading">
            <SectionHeading
              id="topic-stories-heading"
              action={<SortControl path={path} current={sort} label="Sort" />}
            >
              All {topic.name} stories
            </SectionHeading>
            <div className="flex flex-col gap-30">
              {posts.map((post, index) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="row"
                  headingLevel="h3"
                  priority={!key && index === 0}
                />
              ))}
            </div>
            <div className="mt-30 flex flex-wrap items-center justify-between gap-12">
              <span className="type-small text-body">
                Showing {shownFrom}–{shownFrom + posts.length - 1} of {topic.publicCount}
              </span>
              <Pagination
                page={page}
                totalPages={pages}
                hrefFor={(p) => listingHref(path, { sort, page: p })}
                label={`${topic.name} pages`}
                className="mt-0"
              />
            </div>
          </section>
        </SidebarLayout>
      </Container>
    </>
  );
}
