import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { categories, contentChanges, postTags, posts, tags, topics } from "@/server/db/schema";
import type { ChangeContext } from "@/server/services/changes";
import { ConflictError, StaleError, ValidationError } from "@/server/services/errors";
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
} from "@/server/services/taxonomy";
import {
  closeTestPools,
  createAuthor,
  createCategory,
  createPost,
  createTag,
  createTopic,
  resetDb,
} from "./helpers";

/** Feature 003 US3 (data-model.md, research.md R-06, R-07, R-10). */
beforeEach(resetDb);
afterAll(closeTestPools);

const manage = (expectedUpdatedAt?: Date): ChangeContext => ({
  source: "manage",
  ipHash: "b".repeat(64),
  expectedUpdatedAt,
});
const changes = (entityId: string) =>
  db.select().from(contentChanges).where(eq(contentChanges.entityId, entityId));

describe("categories", () => {
  it("creates, renames with a redirect, and records each change", async () => {
    const created = await saveCategory({ name: "Science" }, { create: true }, manage());
    expect(created.slug).toBe("science");
    const [row] = await db.select().from(categories).where(eq(categories.id, created.id));
    const renamed = await saveCategory(
      { name: "Science and Tech", slug: "science-tech" },
      { id: created.id },
      manage(row!.updatedAt),
    );
    expect(renamed.slug).toBe("science-tech");
    expect(renamed.summary.join(" ")).toContain("redirect science → science-tech");
    expect((await changes(created.id)).map((c) => c.action).sort()).toEqual([
      "create",
      "rename_slug",
    ]);
  });

  it("refuses duplicate names regardless of case, and duplicate addresses", async () => {
    await saveCategory({ name: "Science" }, { create: true }, manage());
    await expect(
      saveCategory({ name: "SCIENCE", slug: "other" }, { create: true }, manage()),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      saveCategory({ name: "Different", slug: "science" }, { create: true }, manage()),
    ).rejects.toMatchObject({ fieldErrors: { slug: expect.stringContaining("already exists") } });
  });

  it("reorders the navigation all-or-nothing and refuses a stale version", async () => {
    const a = await createCategory({ name: "A", slug: "a", navOrder: 1 });
    const b = await createCategory({ name: "B", slug: "b", navOrder: 2 });
    await reorderNavigation(
      [
        { id: b.id, version: b.updatedAt },
        { id: a.id, version: a.updatedAt },
      ],
      manage(),
    );
    const rows = await db.select().from(categories);
    expect(rows.find((r) => r.id === b.id)?.navOrder).toBe(1);
    expect(rows.find((r) => r.id === a.id)?.navOrder).toBe(2);
    await expect(
      reorderNavigation(
        [
          { id: a.id, version: a.updatedAt }, // stale now
          { id: b.id, version: new Date(0) },
        ],
        manage(),
      ),
    ).rejects.toBeInstanceOf(StaleError);
  });

  it("refuses to delete a section that still has posts, naming how many", async () => {
    const category = await createCategory({ name: "Busy", slug: "busy" });
    const author = await createAuthor();
    await createPost({ title: "One", categoryId: category.id, authorId: author.id });
    await createPost({
      title: "Two",
      categoryId: category.id,
      authorId: author.id,
      status: "draft",
      publishedAt: null,
    });
    const error = await deleteCategory(category.id, manage()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictError);
    expect((error as Error).message).toContain("Move its 2 posts");
    const empty = await createCategory({ name: "Empty", slug: "empty" });
    await deleteCategory(empty.id, manage(empty.updatedAt));
    expect(await db.select().from(categories).where(eq(categories.id, empty.id))).toHaveLength(0);
  });
});

describe("tags", () => {
  it("merges A into B: posts carry B, A is gone, its page redirects, tag text updated", async () => {
    const category = await createCategory();
    const author = await createAuthor();
    const a = await createTag("Alpha");
    const b = await createTag("Beta");
    const both = await createPost({
      title: "Has Both",
      categoryId: category.id,
      authorId: author.id,
      tagIds: [a.id, b.id],
    });
    const onlyA = await createPost({
      title: "Has Alpha",
      categoryId: category.id,
      authorId: author.id,
      tagIds: [a.id],
    });
    const [aRow] = await db.select().from(tags).where(eq(tags.id, a.id));
    const outcome = await mergeTags(a.id, b.id, manage(aRow!.updatedAt));
    expect(outcome.tags).toEqual(expect.arrayContaining(["tags", `tag:${a.id}`, `tag:${b.id}`]));
    expect(await db.select().from(tags).where(eq(tags.id, a.id))).toHaveLength(0);
    const links = await db.select().from(postTags);
    expect(
      links
        .filter((l) => l.tagId === b.id)
        .map((l) => l.postId)
        .sort(),
    ).toEqual([both.id, onlyA.id].sort());
    const [post] = await db.select().from(posts).where(eq(posts.id, onlyA.id));
    expect(post?.tagText).toBe("Beta");
    expect((await changes(b.id)).map((c) => c.action)).toEqual(["merge"]);
  });

  it("refuses to merge a tag into itself and refuses a stale merge", async () => {
    const a = await createTag("Solo");
    const b = await createTag("Other");
    await expect(mergeTags(a.id, a.id, manage())).rejects.toBeInstanceOf(ValidationError);
    await expect(mergeTags(a.id, b.id, manage(new Date(0)))).rejects.toBeInstanceOf(StaleError);
  });

  it("deleting a tag keeps its posts public", async () => {
    const category = await createCategory();
    const author = await createAuthor();
    const t = await createTag("Gone");
    const post = await createPost({
      title: "Stays Up",
      categoryId: category.id,
      authorId: author.id,
      tagIds: [t.id],
    });
    await deleteTag(t.id, manage());
    const [row] = await db.select().from(posts).where(eq(posts.id, post.id));
    expect(row?.status).toBe("published");
  });

  it("script upserts by slug still work and log as script", async () => {
    const first = await saveTag(
      { name: "Energy" },
      { upsertBySlug: true },
      {
        source: "script",
        ipHash: null,
      },
    );
    const again = await saveTag(
      { name: "Energy" },
      { upsertBySlug: true },
      {
        source: "script",
        ipHash: null,
      },
    );
    expect(again.id).toBe(first.id);
    expect((await changes(first.id)).every((c) => c.source === "script")).toBe(true);
  });
});

describe("topics and authors", () => {
  it("sets and clears a topic's key story, which must be a public post in the topic", async () => {
    const category = await createCategory();
    const author = await createAuthor();
    const topic = await createTopic("Housing");
    const inTopic = await createPost({
      title: "In The Topic",
      categoryId: category.id,
      authorId: author.id,
      topicIds: [topic.id],
    });
    const outside = await createPost({
      title: "Outside",
      categoryId: category.id,
      authorId: author.id,
    });
    let [row] = await db.select().from(topics).where(eq(topics.id, topic.id));
    await saveTopic(
      { name: "Housing", keyPostSlug: inTopic.slug },
      { id: topic.id },
      manage(row!.updatedAt),
    );
    [row] = await db.select().from(topics).where(eq(topics.id, topic.id));
    expect(row?.keyPostId).toBe(inTopic.id);
    await expect(
      saveTopic(
        { name: "Housing", keyPostSlug: outside.slug },
        { id: topic.id },
        manage(row!.updatedAt),
      ),
    ).rejects.toMatchObject({ fieldErrors: { keyPost: expect.any(String) } });
    await saveTopic(
      { name: "Housing", keyPostSlug: null },
      { id: topic.id },
      manage(row!.updatedAt),
    );
    [row] = await db.select().from(topics).where(eq(topics.id, topic.id));
    expect(row?.keyPostId).toBeNull();
    await deleteTopic(topic.id, manage(row!.updatedAt));
  });

  it("allows two authors with the same name but not the same address", async () => {
    await saveAuthor({ name: "Sam Lee" }, { create: true }, manage());
    await saveAuthor({ name: "Sam Lee", slug: "sam-lee-2" }, { create: true }, manage());
    await expect(saveAuthor({ name: "Sam Lee" }, { create: true }, manage())).rejects.toMatchObject(
      { fieldErrors: { slug: expect.any(String) } },
    );
  });

  it("refuses a stale author edit", async () => {
    const author = await createAuthor({ name: "Pat Doe", slug: "pat-doe" });
    await expect(
      saveAuthor({ name: "Pat Doe", role: "Editor" }, { id: author.id }, manage(new Date(0))),
    ).rejects.toBeInstanceOf(StaleError);
  });
});
