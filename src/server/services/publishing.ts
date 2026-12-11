import "server-only";
import { db } from "@/server/db/client";
import type { Post } from "@/server/db/schema";
import { buildTagText, countWords } from "@/lib/reading-time";
import { slugify } from "@/lib/slug";
import {
  countPostTags,
  ensureTags,
  findAuthorIdBySlug,
  findCategoryIdBySlug,
  findPostBySlug,
  findPostTermIds,
  findTopicsByName,
  insertPost,
  insertSlugRedirect,
  lockPostById,
  lockPostBySlug,
  replacePostTags,
  replacePostTopics,
  updatePost,
} from "@/server/queries/editorial";
import { recordChange, SCRIPT_CONTEXT, isStale, type ChangeContext } from "./changes";
import { ConflictError, NotFoundError, StaleError, ValidationError } from "./errors";
import { missingForPublish, type PostFrontMatter } from "./publishing-schemas";

/**
 * The editorial lifecycle (data-model.md § State transitions › Post). Shared by the operator
 * scripts and the /manage route (constitution v4 §7.1); every write takes a ChangeContext and
 * records one content_changes row in its own transaction (feature 003 research.md R-05, R-06). Every operation runs in one transaction and returns the cache
 * tags the caller must revalidate. Scheduling = `published` + future `published_at`; the
 * `scheduled` enum value is never written (data-model.md § posts visibility rule).
 */
export interface Outcome {
  post: Post;
  summary: string[];
  tags: string[];
}

type Executor = Parameters<typeof findPostBySlug>[1];
type TermIds = { tagIds: string[]; topicIds: string[] };

/**
 * Cache tags touched by a change to `post`: listings, the post itself, its category and (feature
 * 002) its author, tag and topic pages. `before` carries the previous category, author and terms
 * so pages the post left are refreshed too.
 */
async function tagsFor(
  post: Pick<Post, "id" | "categoryId" | "authorId">,
  executor: Executor,
  before: { categoryId?: string; authorId?: string; terms?: TermIds } = {},
): Promise<string[]> {
  const terms = await findPostTermIds(post.id, executor);
  const tagIds = new Set([...terms.tagIds, ...(before.terms?.tagIds ?? [])]);
  const topicIds = new Set([...terms.topicIds, ...(before.terms?.topicIds ?? [])]);
  const list = [
    "posts",
    "trending",
    "authors",
    `post:${post.id}`,
    `category:${post.categoryId}`,
    `author:${post.authorId}`,
    ...[...tagIds].map((id) => `tag:${id}`),
    ...[...topicIds].map((id) => `topic:${id}`),
  ];
  if (before.categoryId && before.categoryId !== post.categoryId) {
    list.push(`category:${before.categoryId}`);
  }
  if (before.authorId && before.authorId !== post.authorId) list.push(`author:${before.authorId}`);
  return [...new Set(list)];
}

/** A slug is immutable once a post has ever been public (it has a published_at). */
const everPublished = (post: Post) => post.publishedAt !== null || post.status === "archived";

export interface ImportInput {
  frontMatter: PostFrontMatter;
  body: string;
  /** Cloudinary public_id after any upload (the importer resolves local files first). */
  featuredImagePublicId?: string;
  /** Rename an existing post from this slug; allowed after publication only with a redirect. */
  renameFrom?: string;
}

export interface SavePostInput extends ImportInput {
  /** Feature 003: update this post (the /manage form). Its slug changes only via `frontMatter.slug`. */
  id?: string;
}

/** Creates or updates a post from front-matter. Never changes status (use publish/unpublish). */
export async function importPost(input: ImportInput): Promise<Outcome> {
  return savePostContent(input, SCRIPT_CONTEXT);
}

/**
 * Creates or updates a post's content (feature 003 research.md R-06): the importer and the /manage
 * post form both call this. With `id`, the row is locked and a stale `ctx.expectedUpdatedAt` is a
 * StaleError (no silent overwrite, FR-016). Never changes status.
 */
export async function savePostContent(input: SavePostInput, ctx: ChangeContext): Promise<Outcome> {
  const fm = input.frontMatter;
  if (input.id) return saveById(input, input.id, ctx);
  const slug = fm.slug ?? slugify(fm.title);
  if (!slug)
    throw new ValidationError("Could not derive a slug from the title.", { slug: "required" });

  return db.transaction(async (tx) => {
    const [categoryId, authorId, topicLookup] = await Promise.all([
      findCategoryIdBySlug(fm.category, tx),
      findAuthorIdBySlug(fm.author, tx),
      findTopicsByName(fm.topics, tx),
    ]);
    const problems: Record<string, string> = {};
    if (!categoryId) problems.category = `There is no section "${fm.category}".`;
    if (!authorId) problems.author = `There is no author "${fm.author}"; create the author first.`;
    if (topicLookup.missing.length) {
      problems.topics = `No topic named ${topicLookup.missing.map((t) => `“${t}”`).join(", ")}; create it under Topics first or leave it out.`;
    }
    if (Object.keys(problems).length)
      throw new ValidationError("Front-matter refers to missing records.", problems);

    const summary: string[] = [];
    let existing = await lockPostBySlug(slug, tx);
    if (input.renameFrom && input.renameFrom !== slug) {
      if (existing)
        throw new ConflictError(`Cannot rename to "${slug}": that slug is already used.`);
      const old = await lockPostBySlug(input.renameFrom, tx);
      if (!old) throw new NotFoundError(`No post with slug "${input.renameFrom}" to rename.`);
      if (everPublished(old)) {
        await insertSlugRedirect(input.renameFrom, old.id, tx);
        summary.push(`redirect ${input.renameFrom} → ${slug}`);
      }
      existing = old;
    }

    if (existing && isStale(ctx, existing.updatedAt)) throw new StaleError("This post");
    const previousTerms = existing ? await findPostTermIds(existing.id, tx) : undefined;
    const imageId = input.featuredImagePublicId ?? fm.featured_image ?? null;
    const values = {
      slug,
      title: fm.title,
      excerpt: fm.excerpt,
      bodyMarkdown: input.body,
      featuredImagePublicId: imageId,
      featuredImageAlt: imageId ? (fm.featured_image_alt ?? null) : null,
      standfirst: fm.standfirst ?? null,
      leadCaption: imageId ? (fm.lead_caption ?? null) : null,
      categoryId: categoryId as string,
      authorId: authorId as string,
      isFeatured: fm.featured,
      wordCount: countWords(input.body),
      tagText: buildTagText(fm.tags),
      seoTitle: fm.seo_title ?? null,
      seoDescription: fm.seo_description ?? null,
      ogImagePublicId: fm.og_image ?? null,
      canonicalUrl: fm.canonical_url ?? null,
    };
    const post = existing
      ? await updatePost(existing.id, values, tx)
      : await insertPost(values, tx);
    const tagRows = await ensureTags(fm.tags, tx);
    await replacePostTags(
      post.id,
      tagRows.map((t) => t.id),
      tx,
    );
    await replacePostTopics(
      post.id,
      topicLookup.found.map((t) => t.id),
      tx,
    );
    summary.unshift(`${existing ? "updated" : "created"} ${slug} (${post.status})`);
    await recordChange(
      ctx,
      "post",
      post.id,
      input.renameFrom && input.renameFrom !== slug
        ? "rename_slug"
        : existing
          ? "update"
          : "create",
      summary.join("; "),
      tx,
    );
    return {
      post,
      summary,
      tags: await tagsFor(post, tx, {
        categoryId: existing?.categoryId,
        authorId: existing?.authorId,
        terms: previousTerms,
      }),
    };
  });
}

/** /manage edit by id: resolves the current slug under a row lock, then saves as above. */
async function saveById(input: SavePostInput, id: string, ctx: ChangeContext): Promise<Outcome> {
  const current = await db.transaction(async (tx) => {
    const row = await lockPostById(id, tx);
    if (!row) throw new NotFoundError("No such post.");
    if (isStale(ctx, row.updatedAt)) throw new StaleError("This post");
    return row;
  });
  const wanted = input.frontMatter.slug ?? current.slug;
  return savePostContent(
    {
      ...input,
      id: undefined,
      frontMatter: { ...input.frontMatter, slug: wanted },
      renameFrom: wanted !== current.slug ? current.slug : undefined,
    },
    // Already checked under the lock; a save in between is caught by the update's own lock below.
    { ...ctx, expectedUpdatedAt: current.updatedAt },
  );
}

/** draft → published, now or at a future time (scheduling). */
export async function publishPost(
  slug: string,
  at?: Date,
  now = new Date(),
  ctx: ChangeContext = SCRIPT_CONTEXT,
): Promise<Outcome> {
  return db.transaction(async (tx) => {
    const post = await lockPostBySlug(slug, tx);
    if (!post) throw new NotFoundError(`No post with slug "${slug}".`);
    if (isStale(ctx, post.updatedAt)) throw new StaleError("This post");
    if (post.status !== "draft") {
      throw new ConflictError(
        `"${slug}" is ${post.status}; only drafts can be published (restore archived posts first).`,
      );
    }
    // Posts saved with an image but no alt text use the title (feature 003 follow-up).
    const altFallback =
      post.featuredImagePublicId && !post.featuredImageAlt?.trim() ? post.title : undefined;
    const missing = missingForPublish({
      ...post,
      featuredImageAlt: altFallback ?? post.featuredImageAlt,
      tagCount: await countPostTags(post.id, tx),
    });
    if (missing.length) {
      throw new ValidationError(
        `Cannot publish "${slug}": missing ${missing.join(", ")}.`,
        Object.fromEntries(missing.map((m) => [m, "required"])),
      );
    }
    const publishedAt = at ?? now;
    const updated = await updatePost(
      post.id,
      {
        status: "published",
        publishedAt,
        ...(altFallback ? { featuredImageAlt: altFallback } : {}),
      },
      tx,
    );
    const scheduled = publishedAt.getTime() > now.getTime();
    const when = scheduled ? `scheduled for ${publishedAt.toISOString()}` : "published now";
    await recordChange(
      ctx,
      "post",
      post.id,
      scheduled ? "schedule" : "publish",
      `${slug}: ${when}`,
      tx,
    );
    return { post: updated, summary: [`${slug}: ${when}`], tags: await tagsFor(updated, tx) };
  });
}

async function transition(
  slug: string,
  from: Post["status"][],
  to: Post["status"],
  label: "unpublish" | "archive" | "restore",
  ctx: ChangeContext,
): Promise<Outcome> {
  return db.transaction(async (tx) => {
    const post = await lockPostBySlug(slug, tx);
    if (!post) throw new NotFoundError(`No post with slug "${slug}".`);
    if (isStale(ctx, post.updatedAt)) throw new StaleError("This post");
    if (!from.includes(post.status)) {
      throw new ConflictError(`"${slug}" is ${post.status}; cannot ${label}.`);
    }
    const updated = await updatePost(post.id, { status: to }, tx);
    await recordChange(ctx, "post", post.id, label, `${slug}: ${post.status} → ${to}`, tx);
    return {
      post: updated,
      summary: [`${slug}: ${post.status} → ${to}`],
      tags: await tagsFor(updated, tx),
    };
  });
}

/** published → draft (the page then returns 404; slug kept). */
export const unpublishPost = (slug: string, ctx: ChangeContext = SCRIPT_CONTEXT) =>
  transition(slug, ["published"], "draft", "unpublish", ctx);
/** published → archived (the page then returns 410; removed from the sitemap). */
export const archivePost = (slug: string, ctx: ChangeContext = SCRIPT_CONTEXT) =>
  transition(slug, ["published"], "archived", "archive", ctx);
/** archived → draft. */
export const restorePost = (slug: string, ctx: ChangeContext = SCRIPT_CONTEXT) =>
  transition(slug, ["archived"], "draft", "restore", ctx);

export async function setFeatured(
  slug: string,
  featured: boolean,
  ctx: ChangeContext = SCRIPT_CONTEXT,
): Promise<Outcome> {
  return db.transaction(async (tx) => {
    const post = await lockPostBySlug(slug, tx);
    if (!post) throw new NotFoundError(`No post with slug "${slug}".`);
    if (isStale(ctx, post.updatedAt)) throw new StaleError("This post");
    const updated = await updatePost(post.id, { isFeatured: featured }, tx);
    await recordChange(
      ctx,
      "post",
      post.id,
      featured ? "feature" : "unfeature",
      `${slug}: featured ${featured ? "on" : "off"}`,
      tx,
    );
    return {
      post: updated,
      summary: [`${slug}: featured ${featured ? "on" : "off"}`],
      tags: await tagsFor(updated, tx),
    };
  });
}
