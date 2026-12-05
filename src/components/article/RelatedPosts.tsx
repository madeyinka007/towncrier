import type { PostSummary } from "@/server/queries/posts";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PostCard } from "./PostCard";

/** Three related stories (FR-011; constitution §8.7 allows up to four), titles at post-title-sm. */
export function RelatedPosts({ posts }: { posts: PostSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="related-heading">
      <SectionHeading id="related-heading">Related stories</SectionHeading>
      <div className="grid gap-24 md:grid-cols-3">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} variant="sm" showExcerpt={false} />
        ))}
      </div>
    </section>
  );
}
