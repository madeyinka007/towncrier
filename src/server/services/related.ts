import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { findRelatedPosts, type PostSummary } from "@/server/queries/posts";

/** Related articles for a post page: up to 4, ranked per constitution §8.7. */
export async function getRelatedPosts(post: {
  id: string;
  categoryId: string;
}): Promise<PostSummary[]> {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `post:${post.id}`);
  return findRelatedPosts(post, 4);
}
