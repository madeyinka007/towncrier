import Image from "next/image";
import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { cn } from "@/lib/cn";
import { PostMeta } from "./PostMeta";

interface HeroTileProps {
  post: PostSummary;
  size?: "lead" | "small";
  /** The page's single LCP image (constitution §10.2). */
  priority?: boolean;
  headingLevel?: "h2" | "h3";
  className?: string;
}

/**
 * Full-bleed image tile with the title over the hero gradient (Locapitol HeroTile). Text on
 * photos always sits on the gradient so it meets contrast (constitution §5.7). The whole tile
 * is one link; the category is shown as text, not a nested link.
 */
export function HeroTile({
  post,
  size = "lead",
  priority = false,
  headingLevel = "h2",
  className,
}: HeroTileProps) {
  const Heading = headingLevel;
  return (
    <Link
      href={`/article/${post.slug}`}
      className={cn(
        "group relative block overflow-hidden bg-ink-dark",
        size === "lead" ? "aspect-card lg:aspect-auto lg:h-full" : "aspect-card",
        className,
      )}
    >
      {post.featuredImagePublicId ? (
        <Image
          src={post.featuredImagePublicId}
          alt={post.featuredImageAlt ?? ""}
          fill
          preload={priority}
          fetchPriority={priority ? "high" : undefined}
          loading={priority ? "eager" : undefined}
          sizes={
            size === "lead"
              ? "(min-width: 1024px) 770px, 100vw"
              : "(min-width: 1024px) 370px, 100vw"
          }
          className="object-cover transition-transform duration-hero group-hover:scale-105"
        />
      ) : null}
      <span aria-hidden="true" className="hero-gradient absolute inset-0" />
      <span className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-8 p-20">
        <span className="type-category rounded-pill border border-accent-border bg-accent px-8 py-2 text-on-accent">
          {post.categoryName}
        </span>
        <Heading
          className={cn(
            "m-0 text-on-dark",
            size === "lead" ? "type-hero-title" : "type-post-title-md",
          )}
        >
          {post.title}
        </Heading>
        <PostMeta authorName={post.authorName} publishedAt={post.publishedAt} tone="on-dark" />
      </span>
    </Link>
  );
}
