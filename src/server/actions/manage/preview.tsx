"use server";

import "server-only";
import type { ReactNode } from "react";
import { ArticleBody } from "@/components/article/ArticleBody";
import { SITE } from "@/config/site";
import { findImagesWithoutAlt, markdownToHast } from "@/server/integrations/markdown";
import { beginManageAction } from "./guard";

/** Longest body the preview renders (a post body is far shorter in practice). */
const MAX_PREVIEW_CHARS = 200_000;

export type PreviewResult =
  { ok: true; node: ReactNode; imagesWithoutAlt: number } | { ok: false; message: string };

/**
 * Body preview for the /manage post editor (feature 003). Read-only: renders the Markdown through
 * the same sanitising pipeline and ArticleBody as the article page, so what the editor sees is
 * what readers get. Same guard as every /manage action (route on, same origin, rate limit).
 */
export async function previewBodyAction(markdown: unknown): Promise<PreviewResult> {
  const { limited } = await beginManageAction("write");
  if (limited) return { ok: false, message: "Too many requests. Please wait a minute." };
  if (typeof markdown !== "string") return { ok: false, message: "Nothing to preview." };
  if (markdown.length > MAX_PREVIEW_CHARS) {
    return { ok: false, message: "This body is too long to preview." };
  }
  const tree = markdownToHast(markdown, SITE.url);
  return {
    ok: true,
    node: <ArticleBody tree={tree} />,
    imagesWithoutAlt: findImagesWithoutAlt(markdown).length,
  };
}
