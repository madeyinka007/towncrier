import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { findRelatedPosts, type PostSummary } from "@/server/queries/posts";

export const RELATED_COUNT = 3;

/** Related articles for a post page: three (FR-011), ranked per constitution §8.7. */
export async function getRelatedPosts(post: {
  id: string;
  categoryId: string;
}): Promise<PostSummary[]> {
  "use cache";
  cacheLife("editorial");
  cacheTag("posts", `post:${post.id}`);
  return findRelatedPosts(post, RELATED_COUNT);
}
