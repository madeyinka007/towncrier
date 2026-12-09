"use server";

import "server-only";
import {
  deleteCategory,
  deleteTag,
  deleteTopic,
  mergeTags,
  reorderNavigation,
  saveAuthor,
  saveCategory,
  saveTag,
  saveTopic,
  type SaveTarget,
  type TermOutcome,
} from "@/server/services/taxonomy";
import {
  authorInput,
  categoryInput,
  tagInput,
  topicInput,
} from "@/server/services/taxonomy-schemas";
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
 * Category, tag, topic and author Server Actions for /manage (feature 003 contracts/server-actions.md,
 * US3). Same schemas and services as the operator scripts. Empty optional fields clear the value.
 */

const optional = (form: FormData, key: string) => text(form, key) || undefined;
const orNull = <T>(value: T | undefined) => (value === undefined ? null : value);

function target(form: FormData): SaveTarget {
  const id = text(form, "id");
  return id ? { id } : { create: true };
}

const to =
  (entity: string, base: string) =>
  (outcome: TermOutcome): ManageResult => ({
    tags: outcome.tags,
    redirectTo: `${base}/${outcome.id}`,
    entity,
    id: outcome.id,
  });

const back =
  (entity: string, path: string) =>
  (outcome: TermOutcome): ManageResult => ({
    tags: outcome.tags,
    redirectTo: path,
    entity,
    id: outcome.id,
  });

const confirmed = (form: FormData, word: string): ActionState | null =>
  text(form, "confirm") === word
    ? null
    : { ok: false, errors: { confirm: `Type "${word}" to confirm.` } };

// ---- Categories -----------------------------------------------------------------------------

export async function saveCategoryAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction(
    "save_category",
    form,
    async (ctx) => {
      const ogImage = await resolveImage(form, "ogImage", (bytes) => uploadAndRecord(bytes, ctx));
      if ("error" in ogImage) return ogImage.error;
      const parsed = categoryInput.safeParse({
        name: text(form, "name"),
        slug: optional(form, "slug"),
        description: text(form, "description"),
        navOrder: optional(form, "navOrder"),
        inNav: form.getAll("inNav").at(-1) === "true",
        seoTitle: text(form, "seoTitle"),
        seoDescription: text(form, "seoDescription"),
      });
      if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error.issues) };
      const d = parsed.data;
      const outcome = await saveCategory(
        {
          ...d,
          description: orNull(d.description),
          seoTitle: orNull(d.seoTitle),
          seoDescription: orNull(d.seoDescription),
          ogImagePublicId: orNull(ogImage.publicId),
        },
        target(form),
        ctx,
      );
      return to("category", "/manage/categories")(outcome);
    },
    { upload: hasFile(form, "ogImage") },
  );
}

export async function reorderNavigationAction(
  _prev: unknown,
  form: FormData,
): Promise<ActionState> {
  return runManageAction("reorder_navigation", form, async (ctx) => {
    // One row per navigation section: its id, the version it was loaded with and a position.
    const ids = form.getAll("sectionId").map(String);
    const versions = form.getAll("sectionVersion").map(String);
    const positions = form.getAll("position").map((p) => Number(p));
    if (
      !ids.length ||
      ids.length !== versions.length ||
      ids.length !== positions.length ||
      positions.some((p) => !Number.isInteger(p) || p < 1 || p > 100)
    ) {
      return { ok: false, errors: { _form: "Give every section a position from 1 to 100." } };
    }
    const order = ids
      .map((id, i) => ({ id, version: new Date(versions[i]!), position: positions[i]!, i }))
      .sort((a, b) => a.position - b.position || a.i - b.i);
    const outcome = await reorderNavigation(order, ctx);
    return back("category", "/manage/categories")(outcome);
  });
}

export async function deleteCategoryAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("delete_category", form, async (ctx) => {
    const refused = confirmed(form, "delete");
    if (refused) return refused;
    return back("category", "/manage/categories")(await deleteCategory(text(form, "id"), ctx));
  });
}

// ---- Tags -----------------------------------------------------------------------------------

export async function saveTagAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("save_tag", form, async (ctx) => {
    const parsed = tagInput.safeParse({ name: text(form, "name"), slug: optional(form, "slug") });
    if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error.issues) };
    return to("tag", "/manage/tags")(await saveTag(parsed.data, target(form), ctx));
  });
}

export async function mergeTagsAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("merge_tags", form, async (ctx) => {
    const refused = confirmed(form, "merge");
    if (refused) return refused;
    const targetId = text(form, "targetId");
    if (!targetId) return { ok: false, errors: { targetId: "Choose the tag to merge into." } };
    return to("tag", "/manage/tags")(await mergeTags(text(form, "id"), targetId, ctx));
  });
}

export async function deleteTagAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("delete_tag", form, async (ctx) => {
    const refused = confirmed(form, "delete");
    if (refused) return refused;
    return back("tag", "/manage/tags")(await deleteTag(text(form, "id"), ctx));
  });
}

// ---- Topics ---------------------------------------------------------------------------------

export async function saveTopicAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("save_topic", form, async (ctx) => {
    const keyPost = text(form, "keyPost");
    const parsed = topicInput.safeParse({
      name: text(form, "name"),
      slug: optional(form, "slug"),
      description: text(form, "description"),
      isFeatured: form.getAll("isFeatured").at(-1) === "true",
      keyPostSlug: keyPost || undefined,
    });
    if (!parsed.success) {
      return {
        ok: false,
        errors: zodFieldErrors(parsed.error.issues, { keyPostSlug: "keyPost" }),
      };
    }
    const outcome = await saveTopic(
      {
        ...parsed.data,
        description: orNull(parsed.data.description),
        // Empty clears the key story (the topic then shows its newest post).
        keyPostSlug: parsed.data.keyPostSlug ?? null,
      },
      target(form),
      ctx,
    );
    return to("topic", "/manage/topics")(outcome);
  });
}

export async function deleteTopicAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("delete_topic", form, async (ctx) => {
    const refused = confirmed(form, "delete");
    if (refused) return refused;
    return back("topic", "/manage/topics")(await deleteTopic(text(form, "id"), ctx));
  });
}

// ---- Authors --------------------------------------------------------------------------------

export async function saveAuthorAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction(
    "save_author",
    form,
    async (ctx) => {
      const photo = await resolveImage(form, "photo", (bytes) => uploadAndRecord(bytes, ctx));
      if ("error" in photo) return photo.error;
      const parsed = authorInput.safeParse({
        name: text(form, "name"),
        slug: optional(form, "slug"),
        role: text(form, "role"),
        bio: text(form, "bio"),
        joinedYear: optional(form, "joinedYear"),
      });
      if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error.issues) };
      const d = parsed.data;
      const outcome = await saveAuthor(
        {
          ...d,
          role: orNull(d.role),
          bio: orNull(d.bio),
          joinedYear: orNull(d.joinedYear),
          avatarPublicId: orNull(photo.publicId),
        },
        target(form),
        ctx,
      );
      return to("author", "/manage/authors")(outcome);
    },
    { upload: hasFile(form, "photo") },
  );
}
