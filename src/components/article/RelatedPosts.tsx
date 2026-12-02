import type { PostSummary } from "@/server/queries/posts";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PostCard } from "./PostCard";

/** Up to four related articles (constitution §8.7), titles at post-title-sm. */
export function RelatedPosts({ posts }: { posts: PostSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="related-heading">
      <SectionHeading id="related-heading">Related Articles</SectionHeading>
      <div className="grid gap-30 md:grid-cols-2">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} variant="sm" showExcerpt={false} />
        ))}
      </div>
    </section>
  );
}
