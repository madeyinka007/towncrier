import type { Metadata } from "next";
import { SITE } from "@/config/site";
import { ogImageUrl } from "@/lib/cloudinary-loader";

/** SEO helpers (constitution §9.1–§9.2). Pure: no data access. */
export const MAX_DESCRIPTION = 160;

/** Truncates at a word boundary to ≤ max characters, adding an ellipsis when cut. */
export function truncateDescription(text: string, max = MAX_DESCRIPTION): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** Absolute URL on the site origin. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`;
}

export function firstNonEmpty(...values: Array<string | null | undefined>): string {
  return values.find((v) => typeof v === "string" && v.trim().length > 0)?.trim() ?? "";
}

interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  canonical?: string | null;
  imagePublicId?: string | null;
  imageAlt?: string;
  type?: "website" | "article";
  article?: {
    publishedTime: string;
    modifiedTime: string;
    section: string;
    tags: string[];
    authors: string[];
  };
  noindex?: boolean;
}

/** Builds full metadata: title, description, canonical, Open Graph and X card. */
export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const description = truncateDescription(input.description);
  const url = absoluteUrl(input.canonical || input.path);
  const images = [
    {
      url: input.imagePublicId ? ogImageUrl(input.imagePublicId) : absoluteUrl(SITE.defaultOgImage),
      width: 1200,
      height: 630,
      alt: input.imagePublicId ? (input.imageAlt ?? input.title) : SITE.name,
    },
  ];
  return {
    title: input.title,
    description,
    alternates: { canonical: url },
    robots: input.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title: input.title,
      description,
      url,
      siteName: SITE.name,
      locale: SITE.locale,
      ...(input.type === "article" && input.article
        ? {
            type: "article",
            publishedTime: input.article.publishedTime,
            modifiedTime: input.article.modifiedTime,
            section: input.article.section,
            tags: input.article.tags,
            authors: input.article.authors,
          }
        : { type: "website" }),
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description,
      images: images.map((i) => i.url),
    },
  };
}
