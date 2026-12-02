import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { HeroTile } from "@/components/article/HeroTile";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { Container } from "@/components/layout/Container";
import { NewsletterForm } from "@/components/engagement/NewsletterForm";
import {
  subscribeNewsletterAction,
  type NewsletterNotice,
} from "@/server/actions/newsletter-actions";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SITE } from "@/config/site";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { listNavCategories } from "@/server/queries/categories";
import {
  listFeaturedPosts,
  listLatestByCategories,
  listLatestPosts,
  listTrendingPosts,
} from "@/server/queries/posts";
import { listFeaturedTopics } from "@/server/queries/taxonomy";

export const metadata: Metadata = {
  ...buildPageMetadata({ title: SITE.name, description: SITE.description, path: "/" }),
  title: { absolute: `${SITE.name} — ${SITE.tagline}` },
};

/** All homepage data in one cached unit (constitution §4.3: homepage `minutes`). */
async function getHomepageData() {
  "use cache";
  cacheLife("minutes");
  cacheTag("posts", "nav", "topics", "trending");
  const [featured, trending, categories, topics] = await Promise.all([
    listFeaturedPosts(5),
    listTrendingPosts(5),
    listNavCategories(),
    listFeaturedTopics(),
  ]);
  const latest = await listLatestPosts(
    6,
    featured.map((p) => p.id),
  );
  const byCategory = new Map(
    await listLatestByCategories(
      categories.map((c) => c.id),
      4,
    ),
  );
  return { featured, trending, latest, categories, byCategory, topics };
}

const NEWSLETTER_NOTICES: NewsletterNotice[] = ["subscribed", "invalid", "rate-limited", "error"];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Request-time render (fresh CSP nonce, no DB access at build — research.md R-02).
  await connection();
  const [{ featured, trending, latest, categories, byCategory, topics }, nonce, search] =
    await Promise.all([
      getHomepageData(),
      headers().then((h) => h.get("x-nonce") ?? undefined),
      searchParams,
    ]);
  const notice = NEWSLETTER_NOTICES.find((n) => n === search.newsletter);
  const [lead, ...supporting] = featured;

  return (
    <Container className="flex flex-col gap-40 py-30">
      <JsonLd nonce={nonce} data={[websiteJsonLd(), organizationJsonLd()]} />
      <h1 className="sr-only">{`${SITE.name} — ${SITE.tagline}`}</h1>

      {lead ? (
        <section aria-labelledby="featured-heading">
          <SectionHeading id="featured-heading">Top Stories</SectionHeading>
          <div className="grid gap-30 lg:grid-cols-3">
            <HeroTile post={lead} priority className="lg:col-span-2" headingLevel="h3" />
            {supporting.length ? (
              <div className="flex flex-col gap-20">
                {supporting.map((post) => (
                  <PostCard key={post.id} post={post} variant="list" />
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {trending.length ? (
        <section aria-labelledby="trending-heading">
          <SectionHeading id="trending-heading">Trending</SectionHeading>
          <ol className="m-0 grid list-none gap-20 p-0 md:grid-cols-2 lg:grid-cols-5 lg:gap-30">
            {trending.map((post) => (
              <li key={post.id}>
                <PostCard post={post} variant="sm" showExcerpt={false} />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {latest.length ? (
        <section aria-labelledby="latest-heading">
          <SectionHeading id="latest-heading">Latest</SectionHeading>
          <div className="grid gap-30 md:grid-cols-2 lg:grid-cols-3">
            {latest.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      {categories.map((category) => {
        const posts = byCategory.get(category.id) ?? [];
        if (posts.length === 0) return null;
        const headingId = `category-${category.slug}-heading`;
        return (
          <section key={category.id} aria-labelledby={headingId}>
            <SectionHeading id={headingId} href={`/category/${category.slug}`}>
              {category.name}
            </SectionHeading>
            <div className="grid gap-30 md:grid-cols-2 lg:grid-cols-4">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} variant="md" showExcerpt={false} />
              ))}
            </div>
          </section>
        );
      })}

      {topics.length ? (
        <section aria-labelledby="topics-heading">
          <SectionHeading id="topics-heading">Featured Topics</SectionHeading>
          <ul className="m-0 grid list-none gap-20 p-0 md:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => (
              <li key={topic.id} className="border border-hairline bg-surface-soft p-20">
                <Link href={`/search?topic=${topic.slug}`} className="group flex flex-col gap-6">
                  <span className="type-post-title-md text-heading transition-colors duration-base group-hover:text-accent">
                    {topic.name}
                  </span>
                  {topic.description ? (
                    <span className="type-body text-body">{topic.description}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <NewsletterForm source="/" action={subscribeNewsletterAction} notice={notice} />
    </Container>
  );
}
