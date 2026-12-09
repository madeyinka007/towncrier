import "server-only";
import { db, type Executor } from "@/server/db/client";
import type { TermKind } from "@/server/db/schema";
import { slugify } from "@/lib/slug";
import { findKeyStoryCandidate } from "@/server/queries/editorial";
import {
  copyTagToTarget,
  countPostsInCategory,
  deleteTerm,
  findClash,
  insertTerm,
  lockCategories,
  lockTerm,
  lockTermBySlug,
  postIdsWithTag,
  postIdsWithTopic,
  refreshTagText,
  setNavOrder,
  updateTerm,
  type TermEntity,
} from "@/server/queries/taxonomy-admin";
import { deleteRedirectsTo, writeRename } from "@/server/queries/term-redirects";
import { isStale, recordChange, type ChangeContext } from "./changes";
import { ConflictError, NotFoundError, StaleError, ValidationError } from "./errors";
import type { AuthorInput, CategoryInput, TagInput, TopicInput } from "./taxonomy-schemas";

/**
 * Categories, tags, topics and authors (feature 003 research.md R-06, R-10; data-model.md).
 * One set of rules for the operator scripts and the /manage route: each write runs in one
 * transaction with a row lock, refuses a stale version, refuses duplicate names and slugs, turns
 * slug changes into redirects, records one content_changes row and returns the cache tags to
 * expire. In update values, `undefined` keeps a field and `null` clears it.
 */
export interface TermOutcome {
  id: string;
  slug: string;
  summary: string[];
  tags: string[];
}

/** How a save finds its row: by id (/manage edit), by slug (script upsert) or a new row. */
export type SaveTarget = { id: string } | { upsertBySlug: true } | { create: true };

const LABEL: Record<TermEntity, string> = {
  category: "section",
  tag: "tag",
  topic: "topic",
  author: "author",
};

const CACHE_TAGS: Record<TermEntity, (id: string) => string[]> = {
  category: (id) => ["nav", "posts", "settings", `category:${id}`],
  tag: (id) => ["tags", "posts", `tag:${id}`],
  topic: (id) => ["topics", "posts", `topic:${id}`],
  author: (id) => ["posts", "authors", `author:${id}`],
};

type Values = Record<string, unknown> & { name: string; slug?: string };

/** Shared save path for all four kinds. */
async function saveTerm<K extends TermEntity>(
  kind: K,
  values: Values,
  target: SaveTarget,
  ctx: ChangeContext,
  extra?: (row: { id: string }, tx: Executor) => Promise<string[]>,
): Promise<TermOutcome> {
  const slug = values.slug ?? slugify(values.name);
  if (!slug)
    throw new ValidationError("Could not make an address from the name.", { slug: "Required." });
  return db.transaction(async (tx) => {
    const existing =
      "id" in target
        ? await lockTerm(kind, target.id, tx)
        : "upsertBySlug" in target
          ? await lockTermBySlug(kind, slug, tx)
          : null;
    if ("id" in target && !existing)
      throw new NotFoundError(`That ${LABEL[kind]} no longer exists.`);
    if (existing && isStale(ctx, existing.updatedAt)) throw new StaleError(`This ${LABEL[kind]}`);
    const clash = await findClash(kind, values.name, slug, existing?.id ?? null, tx);
    if (clash) {
      const what = clash.field === "name" ? `named "${values.name}"` : `at the address "${slug}"`;
      throw new ValidationError(`A ${LABEL[kind]} ${what} already exists.`, {
        [clash.field]: `A ${LABEL[kind]} ${what} already exists.`,
      });
    }
    const set = Object.fromEntries(
      Object.entries({ ...values, slug }).filter(([, v]) => v !== undefined),
    );
    const row = existing
      ? await updateTerm(kind, existing.id, set as never, tx)
      : await insertTerm(kind, set as never, tx);
    const summary = [`${existing ? "updated" : "created"} ${LABEL[kind]} ${row.slug}`];
    let action: "create" | "update" | "rename_slug" = existing ? "update" : "create";
    if (existing && existing.slug !== row.slug) {
      await writeRename(kind as TermKind, existing.slug, row.slug, tx);
      summary.push(`redirect ${existing.slug} → ${row.slug}`);
      action = "rename_slug";
    }
    const extraTags = extra ? await extra(row, tx) : [];
    await recordChange(ctx, kind, row.id, action, summary.join("; "), tx);
    return {
      id: row.id,
      slug: row.slug,
      summary,
      tags: [...new Set([...CACHE_TAGS[kind](row.id), ...extraTags])],
    };
  });
}

// ---- Categories -----------------------------------------------------------------------------

export type CategoryValues = Omit<
  CategoryInput,
  "description" | "seoTitle" | "seoDescription" | "ogImagePublicId"
> & {
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImagePublicId?: string | null;
};

export function saveCategory(values: CategoryValues, target: SaveTarget, ctx: ChangeContext) {
  return saveTerm("category", values, target, ctx);
}

/** Sets the navigation order of the listed categories (1, 2, 3…); all or nothing. */
export async function reorderNavigation(
  order: Array<{ id: string; version: Date | undefined }>,
  ctx: ChangeContext,
): Promise<TermOutcome> {
  const ids = order.map((o) => o.id);
  if (new Set(ids).size !== ids.length) throw new ValidationError("A section is listed twice.");
  return db.transaction(async (tx) => {
    const rows = await lockCategories(ids, tx);
    if (rows.length !== ids.length) throw new NotFoundError("A section no longer exists.");
    for (const item of order) {
      const row = rows.find((r) => r.id === item.id)!;
      if (isStale({ ...ctx, expectedUpdatedAt: item.version }, row.updatedAt)) {
        throw new StaleError("The section order");
      }
    }
    await setNavOrder(
      order.map((o, i) => ({ id: o.id, navOrder: i + 1 })),
      tx,
    );
    const slugs = order.map((o) => rows.find((r) => r.id === o.id)!.slug);
    await recordChange(ctx, "category", "navigation", "reorder", `order: ${slugs.join(", ")}`, tx);
    return {
      id: "navigation",
      slug: "",
      summary: [`navigation order: ${slugs.join(", ")}`],
      tags: ["nav", ...ids.map((id) => `category:${id}`)],
    };
  });
}

/** Refused while the category has posts in any status (data-model.md § Category deletion). */
export async function deleteCategory(id: string, ctx: ChangeContext): Promise<TermOutcome> {
  return db.transaction(async (tx) => {
    const row = await lockTerm("category", id, tx);
    if (!row) throw new NotFoundError("That section no longer exists.");
    if (isStale(ctx, row.updatedAt)) throw new StaleError("This section");
    const n = await countPostsInCategory(id, tx);
    if (n > 0) {
      throw new ConflictError(`Move its ${n} post${n === 1 ? "" : "s"} to another section first.`);
    }
    await deleteRedirectsTo("category", row.slug, tx);
    await deleteTerm("category", id, tx);
    await recordChange(ctx, "category", id, "delete", `deleted section ${row.slug}`, tx);
    return { id, slug: row.slug, summary: [`deleted ${row.slug}`], tags: CACHE_TAGS.category(id) };
  });
}

// ---- Tags -----------------------------------------------------------------------------------

export function saveTag(values: TagInput, target: SaveTarget, ctx: ChangeContext) {
  return saveTerm("tag", values, target, ctx, async (row, tx) => {
    // Search matches tag names (posts.tag_text); keep it current after a rename.
    const ids = await postIdsWithTag(row.id, tx);
    await refreshTagText(ids, tx);
    return []; // Post tag lists are cached under "tags" (src/server/queries/taxonomy.ts).
  });
}

/** Moves every post from `sourceId` to `targetId`, deletes the source, redirects its page. */
export async function mergeTags(
  sourceId: string,
  targetId: string,
  ctx: ChangeContext,
): Promise<TermOutcome> {
  if (sourceId === targetId) {
    throw new ValidationError("Choose a different tag to merge into.", {
      targetId: "Choose a different tag.",
    });
  }
  return db.transaction(async (tx) => {
    const source = await lockTerm("tag", sourceId, tx);
    const target = await lockTerm("tag", targetId, tx);
    if (!source || !target) throw new NotFoundError("One of the tags no longer exists.");
    if (isStale(ctx, source.updatedAt)) throw new StaleError("This tag");
    const ids = await postIdsWithTag(sourceId, tx);
    await copyTagToTarget(sourceId, targetId, tx);
    await deleteTerm("tag", sourceId, tx);
    await writeRename("tag", source.slug, target.slug, tx);
    await refreshTagText(ids, tx);
    const summary = `merged tag ${source.slug} into ${target.slug} (${ids.length} posts)`;
    await recordChange(ctx, "tag", targetId, "merge", summary, tx);
    return {
      id: targetId,
      slug: target.slug,
      summary: [summary],
      tags: [...new Set([...CACHE_TAGS.tag(sourceId), ...CACHE_TAGS.tag(targetId)])],
    };
  });
}

/** Posts lose the tag but keep their status (spec edge case). */
export async function deleteTag(id: string, ctx: ChangeContext): Promise<TermOutcome> {
  return db.transaction(async (tx) => {
    const row = await lockTerm("tag", id, tx);
    if (!row) throw new NotFoundError("That tag no longer exists.");
    if (isStale(ctx, row.updatedAt)) throw new StaleError("This tag");
    const ids = await postIdsWithTag(id, tx);
    await deleteRedirectsTo("tag", row.slug, tx);
    await deleteTerm("tag", id, tx);
    await refreshTagText(ids, tx);
    await recordChange(
      ctx,
      "tag",
      id,
      "delete",
      `deleted tag ${row.slug} (${ids.length} posts)`,
      tx,
    );
    return {
      id,
      slug: row.slug,
      summary: [`deleted ${row.slug}`],
      tags: CACHE_TAGS.tag(id),
    };
  });
}

// ---- Topics ---------------------------------------------------------------------------------

export type TopicValues = Omit<TopicInput, "description" | "keyPostSlug"> & {
  description?: string | null;
  /** A post slug, null to clear, undefined to keep. */
  keyPostSlug?: string | null;
};

export function saveTopic(values: TopicValues, target: SaveTarget, ctx: ChangeContext) {
  const { keyPostSlug, ...rest } = values;
  return saveTerm("topic", rest, target, ctx, async (row, tx) => {
    if (keyPostSlug === undefined) return [];
    let keyPostId: string | null = null;
    if (keyPostSlug !== null) {
      const post = await findKeyStoryCandidate(keyPostSlug, row.id);
      if (!post) {
        throw new ValidationError(`"${keyPostSlug}" is not a published post in this topic.`, {
          keyPost: "Choose a published post in this topic, or leave empty.",
        });
      }
      keyPostId = post.id;
    }
    await updateTerm("topic", row.id, { keyPostId }, tx);
    return [];
  });
}

export async function deleteTopic(id: string, ctx: ChangeContext): Promise<TermOutcome> {
  return db.transaction(async (tx) => {
    const row = await lockTerm("topic", id, tx);
    if (!row) throw new NotFoundError("That topic no longer exists.");
    if (isStale(ctx, row.updatedAt)) throw new StaleError("This topic");
    const n = (await postIdsWithTopic(id, tx)).length;
    await deleteRedirectsTo("topic", row.slug, tx);
    await deleteTerm("topic", id, tx);
    await recordChange(ctx, "topic", id, "delete", `deleted topic ${row.slug} (${n} posts)`, tx);
    return {
      id,
      slug: row.slug,
      summary: [`deleted ${row.slug}`],
      tags: CACHE_TAGS.topic(id),
    };
  });
}

// ---- Authors --------------------------------------------------------------------------------

export type AuthorValues = Omit<AuthorInput, "role" | "bio" | "joinedYear" | "avatarPublicId"> & {
  role?: string | null;
  bio?: string | null;
  joinedYear?: number | null;
  avatarPublicId?: string | null;
};

export function saveAuthor(values: AuthorValues, target: SaveTarget, ctx: ChangeContext) {
  return saveTerm("author", values, target, ctx);
}
