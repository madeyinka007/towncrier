import Link from "next/link";
import type { PostSummary } from "@/server/queries/posts";
import { Container } from "@/components/layout/Container";

function Headlines({ posts, copy = false }: { posts: PostSummary[]; copy?: boolean }) {
  return (
    <ul
      className={
        copy
          ? "ticker-copy m-0 flex list-none gap-16 p-0 pr-16"
          : "m-0 flex list-none gap-16 p-0 pr-16"
      }
      aria-hidden={copy || undefined}
      // The duplicate exists only for the seamless loop; it is never focusable or announced.
      inert={copy || undefined}
    >
      {posts.map((post) => (
        <li key={post.id} className="flex items-center gap-16 whitespace-nowrap">
          <Link
            href={`/article/${post.slug}`}
            className="type-label text-heading hover:text-accent"
          >
            {post.title}
          </Link>
          <span aria-hidden="true" className="text-faint">
            /
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * "Just in" headline ticker (FR-006, research.md R-30): pure CSS, no JavaScript. Every headline
 * is a link; it pauses on hover and focus and stays still for readers who prefer reduced motion.
 */
export function Ticker({ posts }: { posts: PostSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-label="Just in" className="border-b border-border-light">
      <Container className="flex h-touch items-center gap-16 overflow-hidden">
        <span className="type-caption flex flex-none items-center gap-8 border-r border-border-light pr-16 text-accent">
          <span aria-hidden="true" className="size-6 rounded-circle bg-accent" />
          Just in
        </span>
        <div className="ticker-window min-w-0 flex-1 overflow-hidden">
          <div className="ticker-track flex w-max">
            <Headlines posts={posts} />
            <Headlines posts={posts} copy />
          </div>
        </div>
      </Container>
    </section>
  );
}
