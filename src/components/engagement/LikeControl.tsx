import { cookies, headers } from "next/headers";
import { readVisitorId } from "@/lib/visitor";
import { hasVisitorLiked } from "@/server/queries/likes";
import { toggleLikeAction } from "@/server/actions/like-actions";
import { LikeButton } from "./LikeButton";

/**
 * Resolves this visitor's liked state at request time — never part of cached HTML
 * (constitution §4.3). Render inside <Suspense> with a LikeButton fallback.
 */
export async function LikeControl({
  postId,
  slug,
  likeCount,
}: {
  postId: string;
  slug: string;
  likeCount: number;
}) {
  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  const visitorId = readVisitorId(cookieStore, requestHeaders);
  const liked = visitorId ? await hasVisitorLiked(postId, visitorId) : false;
  return (
    <LikeButton
      postId={postId}
      slug={slug}
      initialLiked={liked}
      initialCount={likeCount}
      action={toggleLikeAction}
    />
  );
}
