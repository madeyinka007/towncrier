import type { PostSummary } from "@/server/queries/posts";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PostCard } from "./PostCard";

/** Sidebar widget: most-read in the last 7 days (constitution §8.4). Hidden when empty. */
export function TrendingList({
  posts,
  headingId = "sidebar-trending",
}: {
  posts: PostSummary[];
  headingId?: string;
}) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby={headingId}>
      <SectionHeading id={headingId}>Trending</SectionHeading>
      <ol className="m-0 flex list-none flex-col gap-20 p-0">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} variant="list" />
          </li>
        ))}
      </ol>
    </section>
  );
}
