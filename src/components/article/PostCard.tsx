import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { CategoryTag } from "@/components/ui/CategoryTag";
import { cn } from "@/lib/cn";
import { PostImage } from "./PostImage";
import { PostMeta } from "./PostMeta";

/**
 * lg/md/sm: grid cards. list: thumbnail left. compact: text left, thumbnail right (sidebar lists).
 * row: wide image left with title, meta, excerpt and "Read more" (Latest news, topic and author
 * listings; feature 002 design).
 */
type CardVariant = "lg" | "md" | "sm" | "list" | "compact" | "row";

interface PostCardProps {
  post: PostSummary;
  variant?: CardVariant;
  /** Hide the excerpt (e.g. dense blocks). */
  showExcerpt?: boolean;
  headingLevel?: "h2" | "h3";
  priority?: boolean;
  /** Show "By {author}" in the meta row (author pages hide it). */
  showAuthor?: boolean;
  /** Show the comment count in the meta row (category listings). */
  showComments?: boolean;
}

const TITLE: Record<CardVariant, string> = {
  lg: "type-post-title-lg",
  md: "type-post-title-md",
  sm: "type-post-title-sm",
  list: "type-post-title-sm",
  compact: "type-post-title-sm",
  row: "type-post-title-lg",
};

/**
 * The workhorse teaser (Locapitol PostCard): grid card (lg/md/sm) or thumbnail list item.
 * One link target per card — the title — with the image as a decorative duplicate link.
 */
export function PostCard({
  post,
  variant = "lg",
  showExcerpt = variant === "lg",
  headingLevel = "h3",
  priority = false,
  showAuthor = true,
  showComments = false,
}: PostCardProps) {
  const href = `/article/${post.slug}`;
  const Heading = headingLevel;
  const title = (
    <Heading className={cn("m-0 text-heading", TITLE[variant])}>
      <Link href={href} className="transition-colors duration-base hover:text-accent">
        {post.title}
      </Link>
    </Heading>
  );

  const meta = (
    <PostMeta
      authorName={showAuthor ? post.authorName : undefined}
      publishedAt={post.publishedAt}
      commentCount={showComments ? post.commentCount : undefined}
    />
  );

  if (variant === "compact") {
    return (
      <article className="grid grid-cols-[minmax(0,1fr)_var(--size-compact-thumb)] items-start gap-16 border-b border-border-light py-16 last:border-b-0">
        <div className="flex flex-col gap-6">
          {title}
          <PostMeta publishedAt={post.publishedAt} />
        </div>
        <Link href={href} tabIndex={-1} aria-hidden="true">
          <PostImage publicId={post.featuredImagePublicId} alt="" sizes="96px" />
        </Link>
      </article>
    );
  }

  if (variant === "row") {
    return (
      <article className="grid items-start gap-20 border-b border-border-light pb-30 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-24">
        <div className="relative">
          <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
            <PostImage
              publicId={post.featuredImagePublicId}
              alt=""
              priority={priority}
              sizes="(min-width: 1024px) 330px, (min-width: 768px) 40vw, 100vw"
            />
          </Link>
          <CategoryTag
            href={`/category/${post.categorySlug}`}
            className="absolute bottom-12 left-12"
          >
            {post.categoryName}
          </CategoryTag>
        </div>
        <div className="flex flex-col gap-12">
          {title}
          {meta}
          <p className="type-body m-0 line-clamp-3 text-body">{post.excerpt}</p>
          <Link
            href={href}
            className="type-caption group inline-flex items-center gap-12 text-heading"
          >
            <span
              aria-hidden="true"
              className="h-px w-readmore-rule bg-heading transition-[width] duration-base group-hover:w-rule-grown"
            />
            Read more<span className="sr-only">: {post.title}</span>
          </Link>
        </div>
      </article>
    );
  }

  if (variant === "list") {
    return (
      <article className="flex items-start gap-12">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="w-list-thumb shrink-0">
          <PostImage publicId={post.featuredImagePublicId} alt="" sizes="120px" />
        </Link>
        <div className="flex flex-col gap-6">
          {title}
          <PostMeta publishedAt={post.publishedAt} />
        </div>
      </article>
    );
  }

  return (
    <article className="flex flex-col gap-8">
      <div className="relative">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
          <PostImage
            publicId={post.featuredImagePublicId}
            alt=""
            priority={priority}
            sizes="(min-width: 1024px) 370px, (min-width: 768px) 50vw, 100vw"
          />
        </Link>
        <CategoryTag href={`/category/${post.categorySlug}`} className="absolute bottom-8 left-8">
          {post.categoryName}
        </CategoryTag>
      </div>
      {title}
      {showExcerpt ? <p className="type-body m-0 line-clamp-2 text-body">{post.excerpt}</p> : null}
      {meta}
    </article>
  );
}
