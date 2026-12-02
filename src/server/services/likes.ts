import "server-only";
import { setLikeRow } from "@/server/queries/likes";
import { NotFoundError } from "./errors";

/** The one "a like counts once per visitor" rule (constitution Principle II, §8.3). */
export async function setLike(
  postId: string,
  visitorId: string,
  liked: boolean,
): Promise<{ liked: boolean; likeCount: number }> {
  const likeCount = await setLikeRow(postId, visitorId, liked);
  if (likeCount === null) throw new NotFoundError("Post is not public.");
  return { liked, likeCount };
}
