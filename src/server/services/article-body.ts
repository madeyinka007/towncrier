import "server-only";
import type { Root } from "hast";
import { cacheLife, cacheTag } from "next/cache";
import { SITE } from "@/config/site";
import { markdownToHast } from "@/server/integrations/markdown";

/** Sanitized article tree, cached per post (research.md R-05). Rendered by ArticleBody. */
export async function getArticleBodyTree(postId: string, markdown: string): Promise<Root> {
  "use cache";
  cacheLife("hours");
  cacheTag(`post:${postId}`);
  return markdownToHast(markdown, SITE.url);
}
