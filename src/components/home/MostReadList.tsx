import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { formatLongDate, toIsoString } from "@/lib/dates";

/** Numbered "Most read" list (FR-010; also on category and author pages). */
export function MostReadList({ posts }: { posts: PostSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <ol className="m-0 list-none p-0">
      {posts.map((post, index) => (
        <li
          key={post.id}
          className="grid grid-cols-[var(--size-heading-bar)_minmax(0,1fr)] gap-12 border-b border-border-light py-14 last:border-b-0"
        >
          <span aria-hidden="true" className="type-hero-title text-accent">
            {index + 1}
          </span>
          <div className="flex flex-col gap-6">
            <Link
              href={`/article/${post.slug}`}
              className="type-post-title-sm text-heading hover:text-accent"
            >
              {post.title}
            </Link>
            {post.publishedAt ? (
              <time className="type-meta text-meta" dateTime={toIsoString(post.publishedAt)}>
                {formatLongDate(post.publishedAt)}
              </time>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
