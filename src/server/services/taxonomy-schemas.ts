import "server-only";
import { z } from "zod";
import { slugParam } from "@/lib/params";

/**
 * Shared input schemas for categories, tags, topics and authors (feature 003 research.md R-06,
 * data-model.md § Validation rules). Used by the operator scripts and the /manage actions alike;
 * limits mirror the database columns.
 */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** data-model.md Category.name, Category.slug, Category.description, Category.navOrder,
 * Category.inNav, Category.seoTitle, Category.seoDescription. */
export const categoryInput = z.object({
  name: z.string().trim().min(1, "Required.").max(60),
  slug: slugParam.optional(),
  description: optionalText(300),
  navOrder: z.coerce.number().int().min(0).max(1000).optional(),
  inNav: z.boolean().optional(),
  seoTitle: optionalText(60),
  seoDescription: optionalText(160),
  ogImagePublicId: optionalText(255),
});
export type CategoryInput = z.infer<typeof categoryInput>;

/** data-model.md Tag.name (and its slug). */
export const tagInput = z.object({
  name: z.string().trim().min(1, "Required.").max(60),
  slug: slugParam.optional(),
});
export type TagInput = z.infer<typeof tagInput>;

/** data-model.md Topic.name, Topic.description, Topic.isFeatured, Topic.keyPostSlug. */
export const topicInput = z.object({
  name: z.string().trim().min(1, "Required.").max(60),
  slug: slugParam.optional(),
  description: optionalText(300),
  isFeatured: z.boolean().optional(),
  /** A post slug, "none" to clear, or undefined to leave unchanged. */
  keyPostSlug: z.union([slugParam, z.literal("none")]).optional(),
});
export type TopicInput = z.infer<typeof topicInput>;

/** data-model.md Author.name, Author.slug, Author.role, Author.bio, Author.joinedYear. */
export const authorInput = z.object({
  name: z.string().trim().min(1, "Required.").max(80),
  slug: slugParam.optional(),
  role: optionalText(60),
  bio: optionalText(500),
  joinedYear: z.coerce.number().int().min(1900).max(2100).optional(),
  avatarPublicId: optionalText(255),
});
export type AuthorInput = z.infer<typeof authorInput>;
