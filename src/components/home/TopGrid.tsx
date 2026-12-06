import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { PostCard } from "@/components/article/PostCard";
import { PostImage } from "@/components/article/PostImage";
import { PostMeta } from "@/components/article/PostMeta";
import { CategoryTag } from "@/components/ui/CategoryTag";

/**
 * Top grid (feature 002 design, FR-005): a story list on the left, the lead story in the centre
 * (the page's only `priority` image, constitution §10.2) and two cards on the right. On phones
 * the lead comes first and the side columns stack below it.
 */
export function TopGrid({
  lead,
  list,
  side,
}: {
  lead: PostSummary;
  list: PostSummary[];
  side: PostSummary[];
}) {
  const href = `/article/${lead.slug}`;
  return (
    <section
      aria-label="Top stories"
      className="grid gap-30 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_minmax(0,1fr)]"
    >
      <article className="flex flex-col gap-14 lg:order-2">
        <div className="relative">
          <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
            <PostImage
              publicId={lead.featuredImagePublicId}
              alt=""
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
            />
          </Link>
          <CategoryTag
            href={`/category/${lead.categorySlug}`}
            className="absolute bottom-16 left-16"
          >
            {lead.categoryName}
          </CategoryTag>
        </div>
        <h2 className="type-hero-title m-0 text-heading">
          <Link href={href} className="hover:text-accent">
            {lead.title}
          </Link>
        </h2>
        <p className="type-body m-0 text-body">{lead.excerpt}</p>
        <PostMeta authorName={lead.authorName} publishedAt={lead.publishedAt} />
      </article>
      {list.length ? (
        <div className="flex flex-col gap-14 lg:order-1 lg:border-r lg:border-border-light lg:pr-30">
          {list.map((post) => (
            <PostCard key={post.id} post={post} variant="list" />
          ))}
        </div>
      ) : null}
      {side.length ? (
        <div className="grid gap-24 md:grid-cols-2 lg:order-3 lg:flex lg:flex-col lg:border-l lg:border-border-light lg:pl-30">
          {side.map((post) => (
            <PostCard key={post.id} post={post} variant="sm" showExcerpt={false} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
