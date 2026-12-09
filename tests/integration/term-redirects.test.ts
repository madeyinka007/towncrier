import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { termRedirects } from "@/server/db/schema";
import { findTermRedirect } from "@/server/queries/term-redirects";
import { gateCategory, gateTag, resetRouteGate } from "@/server/services/route-gate";
import { deleteTag, mergeTags, saveCategory, saveTag } from "@/server/services/taxonomy";
import {
  closeTestPools,
  createAuthor,
  createCategory,
  createPost,
  createTag,
  resetDb,
} from "./helpers";

/** Feature 003 research.md R-10, data-model.md § term_redirects. */
beforeEach(async () => {
  await resetDb();
  resetRouteGate();
});
afterAll(closeTestPools);

const script = { source: "script" as const, ipHash: null };

describe("term redirects", () => {
  it("never chains: X→Y then Y→Z leaves X→Z and Y→Z", async () => {
    const t = await saveTag({ name: "Xray", slug: "x" }, { create: true }, script);
    await saveTag({ name: "Xray", slug: "y" }, { id: t.id }, script);
    await saveTag({ name: "Xray", slug: "z" }, { id: t.id }, script);
    expect(await findTermRedirect("tag", "x")).toBe("z");
    expect(await findTermRedirect("tag", "y")).toBe("z");
  });

  it("a slug that becomes live again stops redirecting", async () => {
    const t = await saveTag({ name: "Loop", slug: "a" }, { create: true }, script);
    await saveTag({ name: "Loop", slug: "b" }, { id: t.id }, script);
    await saveTag({ name: "Loop", slug: "a" }, { id: t.id }, script);
    expect(await findTermRedirect("tag", "a")).toBeNull();
    expect(await findTermRedirect("tag", "b")).toBe("a");
  });

  it("deleting a term deletes the redirects that point at it", async () => {
    const t = await saveTag({ name: "Brief", slug: "old" }, { create: true }, script);
    await saveTag({ name: "Brief", slug: "new" }, { id: t.id }, script);
    await deleteTag(t.id, script);
    expect(await db.select().from(termRedirects)).toHaveLength(0);
  });

  it("the route gate answers 308 to the current slug, keeping the page", async () => {
    const category = await createCategory({ name: "Old Name", slug: "old-name" });
    const author = await createAuthor();
    for (let i = 0; i < 13; i += 1) {
      await createPost({ title: `Story ${i}`, categoryId: category.id, authorId: author.id });
    }
    await saveCategory({ name: "New Name", slug: "new-name" }, { id: category.id }, script);
    resetRouteGate();
    expect(await gateCategory("old-name", "2")).toEqual({
      kind: "redirect",
      location: "/category/new-name",
      keepQuery: true,
    });
    expect(await gateCategory("new-name", null)).toEqual({ kind: "pass" });
  });

  it("a merged tag's page redirects to the tag it was merged into", async () => {
    const category = await createCategory();
    const author = await createAuthor();
    const a = await createTag("Merged Away");
    const b = await createTag("Kept");
    await createPost({
      title: "Tagged",
      categoryId: category.id,
      authorId: author.id,
      tagIds: [a.id],
    });
    await mergeTags(a.id, b.id, script);
    resetRouteGate();
    expect(await gateTag("merged-away", null)).toEqual({
      kind: "redirect",
      location: "/tag/kept",
      keepQuery: true,
    });
  });
});
