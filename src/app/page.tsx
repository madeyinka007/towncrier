import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { HeroTile } from "@/components/article/HeroTile";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { Container } from "@/components/layout/Container";
import { NewsletterForm } from "@/components/engagement/NewsletterForm";
import { HighlightSlider } from "@/components/home/HighlightSlider";
import { HotTopics } from "@/components/home/HotTopics";
import { MostReadList } from "@/components/home/MostReadList";
import { TagCloud } from "@/components/home/TagCloud";
import { Ticker } from "@/components/home/Ticker";
import { TopGrid } from "@/components/home/TopGrid";
import { Pagination } from "@/components/ui/Pagination";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SITE } from "@/config/site";
import { firstParam, pageParam } from "@/lib/params";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  subscribeNewsletterAction,
  type NewsletterNotice,
} from "@/server/actions/newsletter-actions";
import { getHomepage } from "@/server/services/homepage";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const hrefFor = (page: number) => (page === 1 ? "/#latest-news" : `/?page=${page}#latest-news`);

async function readPage(props: Props): Promise<number> {
  const parsed = pageParam.safeParse(firstParam((await props.searchParams).page));
  if (!parsed.success) notFound();
  return parsed.data;
}

/** Page 1 is the indexable homepage; Latest news pages 2+ are `noindex, follow` (research R-29). */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await readPage(props);
  if (page === 1) {
    return {
      ...buildPageMetadata({ title: SITE.name, description: SITE.description, path: "/" }),
      title: { absolute: `${SITE.name} — ${SITE.tagline}` },
    };
  }
  return buildPageMetadata({
    title: `Latest news — Page ${page}`,
    description: SITE.description,
    path: `/?page=${page}`,
    noindex: true,
  });
}

const NEWSLETTER_NOTICES: NewsletterNotice[] = ["subscribed", "invalid", "rate-limited", "error"];
const viewAll = "type-meta-author text-meta hover:text-accent";

export default async function HomePage(props: Props) {
  // Request-time render (fresh CSP nonce, no DB access at build — research.md R-02).
  await connection();
  const page = await readPage(props);
  const [home, nonce, search] = await Promise.all([
    getHomepage(page),
    headers().then((h) => h.get("x-nonce") ?? undefined),
    props.searchParams,
  ]);
  // The proxy gate already returns 404 for out-of-range pages (R-17); this is the fallback.
  if (page > home.latestTotalPages) notFound();
  const notice = NEWSLETTER_NOTICES.find((n) => n === search.newsletter);
  const [bigTrend, ...smallTrend] = home.trending;

  return (
    <>
      <JsonLd nonce={nonce} data={[websiteJsonLd(), organizationJsonLd()]} />
      <h1 className="sr-only">{`${SITE.name} — ${SITE.tagline}`}</h1>
      <Ticker posts={home.ticker} />
      <Container className="flex flex-col gap-40 py-30">
        {home.lead ? <TopGrid lead={home.lead} list={home.topList} side={home.sideCards} /> : null}

        {bigTrend ? (
          <section aria-labelledby="trending-heading">
            <SectionHeading id="trending-heading">Trending this week</SectionHeading>
            <ol className="m-0 grid list-none gap-8 p-0 md:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <li className="md:col-span-2 lg:col-span-1 lg:row-span-2">
                <HeroTile post={bigTrend} headingLevel="h3" className="lg:h-full" />
              </li>
              {smallTrend.map((post) => (
                <li key={post.id}>
                  <HeroTile post={post} size="small" headingLevel="h3" />
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <div className="grid gap-40 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-30">
          {home.whatsNew.length ? (
            <section aria-labelledby="whats-new-heading">
              <SectionHeading id="whats-new-heading">What&apos;s new</SectionHeading>
              <div className="grid gap-30 md:grid-cols-2">
                {home.whatsNew.map((post) => (
                  <PostCard key={post.id} post={post} variant="lg" />
                ))}
              </div>
            </section>
          ) : (
            <div />
          )}
          <aside className="flex flex-col gap-40" aria-label="Community and newsletter">
            {home.community ? (
              <section aria-labelledby="community-heading">
                <SectionHeading
                  id="community-heading"
                  action={
                    <Link href={`/category/${home.community.slug}`} className={viewAll}>
                      View all
                    </Link>
                  }
                >
                  Community
                </SectionHeading>
                <div>
                  {home.community.posts.map((post) => (
                    <PostCard key={post.id} post={post} variant="compact" />
                  ))}
                </div>
              </section>
            ) : null}
            <NewsletterForm
              source="/"
              action={subscribeNewsletterAction}
              notice={notice}
              layout="stack"
              instance="home"
              anchorId="newsletter"
              heading="The Morning Bell"
              description="One short email every weekday morning with the stories that matter."
            />
          </aside>
        </div>

        <HighlightSlider posts={home.highlights} />

        <div className="grid gap-40 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-30">
          <section aria-labelledby="latest-news-heading" id="latest-news" className="scroll-mt-30">
            <SectionHeading id="latest-news-heading">Latest news</SectionHeading>
            <div className="flex flex-col gap-30">
              {home.latest.map((post) => (
                <PostCard key={post.id} post={post} variant="row" headingLevel="h3" />
              ))}
            </div>
            {home.latestTotalPages > 1 ? (
              <div className="mt-30 flex flex-wrap items-center justify-between gap-12">
                <span className="type-small text-meta">
                  Page {home.latestPage} of {home.latestTotalPages}
                </span>
                <Pagination
                  page={home.latestPage}
                  totalPages={home.latestTotalPages}
                  hrefFor={hrefFor}
                  label="Latest news pages"
                  className="mt-0"
                />
              </div>
            ) : null}
          </section>
          <aside className="flex flex-col gap-40" aria-label="Most read and tags">
            {home.mostRead.length ? (
              <section aria-labelledby="most-read-heading">
                <SectionHeading id="most-read-heading">Most read</SectionHeading>
                <MostReadList posts={home.mostRead} />
              </section>
            ) : null}
            {home.tags.length ? (
              <section aria-labelledby="tags-heading">
                <SectionHeading id="tags-heading">Tags</SectionHeading>
                <TagCloud tags={home.tags} />
              </section>
            ) : null}
          </aside>
        </div>

        {home.hotTopics.length ? (
          <section aria-labelledby="hot-topics-heading">
            <SectionHeading id="hot-topics-heading">Hot topics</SectionHeading>
            <HotTopics topics={home.hotTopics} />
          </section>
        ) : null}
      </Container>
    </>
  );
}
