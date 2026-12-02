import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { CategoryTag } from "@/components/ui/CategoryTag";
import { cn } from "@/lib/cn";
import { PostImage } from "./PostImage";
import { PostMeta } from "./PostMeta";

type CardVariant = "lg" | "md" | "sm" | "list";

interface PostCardProps {
  post: PostSummary;
  variant?: CardVariant;
  /** Hide the excerpt (e.g. dense blocks). */
  showExcerpt?: boolean;
  headingLevel?: "h2" | "h3";
  priority?: boolean;
}

const TITLE: Record<CardVariant, string> = {
  lg: "type-post-title-lg",
  md: "type-post-title-md",
  sm: "type-post-title-sm",
  list: "type-post-title-sm",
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
      <PostMeta authorName={post.authorName} publishedAt={post.publishedAt} />
    </article>
  );
}
