import "server-only";
import { z } from "zod";
import { slugParam } from "@/lib/params";

/**
 * Editorial input schemas (contracts/operator-cli.md `post:import`, data-model.md § posts).
 * Lengths mirror the database: posts.title ≤110, posts.excerpt ≤200, posts.featured_image_alt
 * ≤250, posts.seo_title ≤60, posts.seo_description ≤160, posts.og_image_public_id ≤255,
 * posts.canonical_url ≤500, slugs per the slug pattern (≤80). Feature 002: posts.standfirst ≤300,
 * posts.lead_caption ≤250 and only with a featured image (data-model.md).
 */
const termName = z.string().trim().min(1).max(60);

export const postFrontMatter = z
  .object({
    title: z.string().trim().min(1, "title is required").max(110),
    slug: slugParam.optional(),
    excerpt: z.string().trim().min(1, "excerpt is required").max(200),
    category: slugParam,
    author: slugParam,
    featured_image: z.string().trim().min(1).max(255).optional(),
    featured_image_alt: z.string().trim().min(1).max(250).optional(),
    standfirst: z.string().trim().min(1).max(300).optional(),
    lead_caption: z.string().trim().min(1).max(250).optional(),
    tags: z.array(termName).default([]),
    topics: z.array(termName).default([]),
    featured: z.boolean().default(false),
    seo_title: z.string().trim().min(1).max(60).optional(),
    seo_description: z.string().trim().min(1).max(160).optional(),
    og_image: z.string().trim().min(1).max(255).optional(),
    canonical_url: z
      .url({ protocol: /^https?$/ })
      .max(500)
      .optional(),
  })
  .strict()
  .refine((fm) => !fm.featured_image || fm.featured_image_alt, {
    message: "featured_image_alt is required when featured_image is set",
    path: ["featured_image_alt"],
  })
  .refine((fm) => !fm.lead_caption || fm.featured_image, {
    message: "lead_caption needs featured_image",
    path: ["lead_caption"],
  });

export type PostFrontMatter = z.infer<typeof postFrontMatter>;

/** Everything constitution §7.3 requires before a post may be published. */
export const publishablePostSchema = z.object({
  title: z.string().min(1).max(110),
  excerpt: z.string().min(1).max(200),
  categoryId: z.uuid(),
  authorId: z.uuid(),
  featuredImagePublicId: z.string().min(1).max(255),
  featuredImageAlt: z.string().trim().min(1).max(250),
  // Task-specific addition (constitution §7.3): at least one tag to publish.
  tagCount: z.number().int().min(1, "at least one tag is required"),
});

const FIELD_NAMES: Record<string, string> = {
  title: "title",
  excerpt: "excerpt",
  categoryId: "category",
  authorId: "author",
  featuredImagePublicId: "featured_image",
  featuredImageAlt: "featured_image_alt",
  tagCount: "tags",
};

/** Names of every missing or invalid publish-time field, in a stable order (empty = publishable). */
export function missingForPublish(candidate: Record<string, unknown>): string[] {
  const result = publishablePostSchema.safeParse(candidate);
  if (result.success) return [];
  const names = new Set(
    result.error.issues.map((i) => FIELD_NAMES[String(i.path[0])] ?? String(i.path[0])),
  );
  return Object.values(FIELD_NAMES).filter((n) => names.has(n));
}

export function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
}
