import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { PostImage } from "@/components/article/PostImage";
import { PostMeta } from "@/components/article/PostMeta";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Icon } from "@/components/ui/icons/Icon";
import { LazyPictureNewsControls } from "./LazyPictureNewsControls";

const pagerLink =
  "touch-target relative inline-flex size-pager items-center justify-center rounded-pill border border-hairline text-heading transition-colors duration-base hover:border-accent hover:bg-accent hover:text-on-accent";

/**
 * Dark "Picture News" slider (feature 003 FR-025/026; feature 002 FR-008, constitution §5.5
 * HighlightSlider): the newest posts of the settings-chosen category. Without JavaScript it is
 * a scroll-snap track whose Previous/Next are anchor links to the neighbouring slide, so every
 * story stays reachable; the lazy controls island upgrades them to buttons with announcements.
 */
export function PictureNews({
  block,
}: {
  block: { name: string; slug: string; posts: PostSummary[] } | null;
}) {
  if (!block || block.posts.length === 0) return null;
  const posts = block.posts;
  const count = posts.length;
  return (
    <section
      aria-labelledby="picture-news-heading"
      aria-roledescription="carousel"
      data-picture-news
    >
      <SectionHeading
        id="picture-news-heading"
        action={
          count > 1 ? (
            <span className="flex items-center gap-6" data-picture-news-pager>
              <a href={`#picture-${count}`} className={pagerLink} data-dir="prev">
                <Icon name="angle-left" label="Previous picture" />
              </a>
              <a href="#picture-2" className={pagerLink} data-dir="next">
                <Icon name="angle-right" label="Next picture" />
              </a>
            </span>
          ) : null
        }
      >
        Picture News
      </SectionHeading>
      <div
        className="flex snap-x snap-mandatory overflow-x-auto bg-ink-dark"
        data-picture-news-track
        tabIndex={-1}
      >
        {posts.map((post, index) => {
          const href = `/article/${post.slug}`;
          const prev = ((index - 1 + count) % count) + 1;
          const next = ((index + 1) % count) + 1;
          return (
            <article
              key={post.id}
              id={`picture-${index + 1}`}
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${count}`}
              className="grid w-full flex-none snap-start lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]"
            >
              <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
                <PostImage
                  publicId={post.featuredImagePublicId}
                  alt=""
                  sizes="(min-width: 1024px) 760px, 100vw"
                  className="h-full"
                />
              </Link>
              <div className="flex flex-col justify-between text-on-dark">
                <div className="flex flex-col items-start gap-16 px-30 py-30">
                  <span className="type-category rounded-pill border border-accent-border bg-accent px-8 py-2 text-on-accent">
                    {post.categoryName}
                  </span>
                  <h3 className="type-hero-title m-0">
                    <Link href={href} className="text-on-dark hover:underline">
                      {post.title}
                    </Link>
                  </h3>
                  <p className="type-body m-0 text-on-dark">{post.excerpt}</p>
                  <PostMeta
                    authorName={post.authorName}
                    publishedAt={post.publishedAt}
                    tone="on-dark"
                  />
                </div>
                {count > 1 ? (
                  <div className="grid grid-cols-2 border-t border-hairline-on-dark">
                    <a
                      href={`#picture-${prev}`}
                      className="type-caption flex h-slider-nav items-center justify-center border-r border-hairline-on-dark text-on-dark hover:bg-ink-dark-2"
                    >
                      Prev
                    </a>
                    <a
                      href={`#picture-${next}`}
                      className="type-caption flex h-slider-nav items-center justify-center text-on-dark hover:bg-ink-dark-2"
                    >
                      Next
                    </a>
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
      {count > 1 ? <LazyPictureNewsControls count={count} /> : null}
    </section>
  );
}
