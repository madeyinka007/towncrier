"use server";

import "server-only";
import { excerptFromMarkdown } from "@/lib/excerpt";
import { notFound } from "next/navigation";
import { getManagePost, type ManagePost } from "@/server/queries/manage";
import { ValidationError } from "@/server/services/errors";
import {
  archivePost,
  publishPost,
  restorePost,
  savePostContent,
  setFeatured,
  unpublishPost,
} from "@/server/services/publishing";
import { postFrontMatter, type PostFrontMatter } from "@/server/services/publishing-schemas";
import { uploadAndRecord } from "@/server/services/images";
import type { ActionState } from "./guard";
import {
  hasFile,
  resolveImage,
  runManageAction,
  text,
  zodFieldErrors,
  type ManageResult,
} from "./run";

/**
 * Post Server Actions for /manage (feature 003 contracts/server-actions.md, US2). Each runs the
 * common steps in run.ts; the services are the same ones the operator scripts use.
 */

/** Front-matter keys → form field names, for error messages next to the right input. */
const FIELDS: Record<string, string> = {
  featured_image: "image",
  featured_image_alt: "imageAlt",
  lead_caption: "leadCaption",
  seo_title: "seoTitle",
  seo_description: "seoDescription",
};

const list = (value: string) =>
  value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

const optional = (value: string) => (value ? value : undefined);

async function requirePost(id: string): Promise<ManagePost> {
  const post = await getManagePost(id);
  if (!post) notFound();
  return post;
}

/** Builds and validates front-matter from the post form. */
function frontMatterFrom(
  form: FormData,
  featured: boolean,
  image: string | undefined,
): { ok: true; fm: PostFrontMatter; body: string } | { ok: false; errors: Record<string, string> } {
  const body = typeof form.get("body") === "string" ? String(form.get("body")) : "";
  const title = text(form, "title");
  const parsed = postFrontMatter.safeParse({
    title,
    slug: optional(text(form, "slug")),
    // Optional on the form: taken from the body when left empty.
    excerpt: text(form, "excerpt") || excerptFromMarkdown(body),
    category: text(form, "category"),
    author: text(form, "author"),
    featured_image: image,
    // Optional on the form: the post title describes the image when no alt text is given.
    featured_image_alt: image ? optional(text(form, "imageAlt")) || optional(title) : undefined,
    lead_caption: image ? optional(text(form, "leadCaption")) : undefined,
    tags: list(text(form, "tags")),
    topics: form
      .getAll("topics")
      .map((t) => String(t).trim())
      .filter(Boolean),
    featured,
    seo_title: optional(text(form, "seoTitle")),
    seo_description: optional(text(form, "seoDescription")),
  });
  if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error.issues, FIELDS) };
  if (!body.trim()) return { ok: false, errors: { body: "Required." } };
  return { ok: true, fm: parsed.data, body };
}

/** The current post as front-matter (for slug changes that keep everything else). */
function frontMatterOf(post: ManagePost): PostFrontMatter {
  return {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    category: post.categorySlug,
    author: post.authorSlug,
    featured_image: post.featuredImagePublicId ?? undefined,
    featured_image_alt: post.featuredImageAlt ?? undefined,
    lead_caption: post.leadCaption ?? undefined,
    tags: post.tagNames,
    topics: post.topicNames,
    featured: post.isFeatured,
    seo_title: post.seoTitle ?? undefined,
    seo_description: post.seoDescription ?? undefined,
    og_image: post.ogImagePublicId ?? undefined,
    canonical_url: post.canonicalUrl ?? undefined,
  };
}

const done = (outcome: { post: { id: string }; tags: string[] }): ManageResult => ({
  tags: outcome.tags,
  redirectTo: `/manage/posts/${outcome.post.id}`,
  entity: "post",
  id: outcome.post.id,
});

export async function savePost(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction(
    "save_post",
    form,
    async (ctx) => {
      const id = text(form, "id");
      const current = id ? await requirePost(id) : null;
      // US4: upload first; a failed upload keeps everything the editor typed.
      const image = await resolveImage(form, "image", (bytes) => uploadAndRecord(bytes, ctx));
      if ("error" in image) return image.error;
      const parsed = frontMatterFrom(form, current?.isFeatured ?? false, image.publicId);
      if (!parsed.ok) return { ok: false, errors: parsed.errors };
      const fm = current ? { ...parsed.fm, slug: current.slug } : parsed.fm;
      // Fields the form doesn't edit are kept.
      if (current) {
        fm.og_image = current.ogImagePublicId ?? undefined;
        fm.canonical_url = current.canonicalUrl ?? undefined;
      }
      return done(
        await savePostContent({ id: current?.id, frontMatter: fm, body: parsed.body }, ctx),
      );
    },
    { fieldNames: FIELDS, upload: hasFile(form, "image") },
  );
}

/** `publishAt` is a local datetime; `tzOffset` is the browser's offset in minutes (UTC if absent). */
function publishTime(form: FormData): Date | undefined {
  const raw = text(form, "publishAt");
  if (!raw) return undefined;
  const offset = Number(text(form, "tzOffset") || "0");
  const utc = new Date(`${raw}:00Z`);
  if (Number.isNaN(utc.getTime()) || !Number.isFinite(offset)) {
    throw new ValidationError("Enter a valid publish time.", { publishAt: "Enter a valid time." });
  }
  return new Date(utc.getTime() + offset * 60_000);
}

export async function publishPostAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("publish_post", form, async (ctx) => {
    const post = await requirePost(text(form, "id"));
    return done(await publishPost(post.slug, publishTime(form), new Date(), ctx));
  });
}

export async function unpublishPostAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("unpublish_post", form, async (ctx) => {
    const post = await requirePost(text(form, "id"));
    return done(await unpublishPost(post.slug, ctx));
  });
}

export async function archivePostAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("archive_post", form, async (ctx) => {
    if (text(form, "confirm") !== "archive") {
      return { ok: false, errors: { confirm: 'Type "archive" to confirm.' } };
    }
    const post = await requirePost(text(form, "id"));
    return done(await archivePost(post.slug, ctx));
  });
}

export async function restorePostAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("restore_post", form, async (ctx) => {
    const post = await requirePost(text(form, "id"));
    return done(await restorePost(post.slug, ctx));
  });
}

export async function setPostFeaturedAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("feature_post", form, async (ctx) => {
    const post = await requirePost(text(form, "id"));
    return done(await setFeatured(post.slug, text(form, "featured") === "true", ctx));
  });
}

export async function changePostSlugAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("rename_post", form, async (ctx) => {
    const post = await requirePost(text(form, "id"));
    const slug = text(form, "slug");
    const fm = { ...frontMatterOf(post), slug };
    const parsed = postFrontMatter.safeParse(fm);
    if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error.issues) };
    return done(
      await savePostContent(
        { id: post.id, frontMatter: parsed.data, body: post.bodyMarkdown },
        ctx,
      ),
    );
  });
}
