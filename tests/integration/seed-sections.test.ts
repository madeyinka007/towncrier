import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { categories, posts, siteSettings } from "@/server/db/schema";
import { seed } from "@/server/db/seed";
import { closeTestPools, createAuthor, createCategory, createPost, resetDb } from "./helpers";

/** Feature 003 US1 (data-model.md § Seed, FR-001–FR-005). */
beforeEach(async () => {
  await resetDb();
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterAll(closeTestPools);

const EXPECTED = [
  ["politics", true, 1],
  ["leadership", true, 2],
  ["policies", true, 3],
  ["opinion", true, 4],
  ["editorial", true, 5],
  ["business", false, 10],
  ["community", false, 11],
  ["gallery", false, 12],
] as const;

async function sections() {
  const rows = await db
    .select({ slug: categories.slug, inNav: categories.inNav, navOrder: categories.navOrder })
    .from(categories);
  return new Map(rows.map((r) => [r.slug, r]));
}

describe("seed: sections (feature 003)", () => {
  it("creates the eight sections with five in the navigation, in order", async () => {
    await seed();
    const rows = await sections();
    for (const [slug, inNav, navOrder] of EXPECTED) {
      expect(rows.get(slug), slug).toEqual({ slug, inNav, navOrder });
    }
    const nav = [...rows.values()]
      .filter((r) => r.inNav)
      .sort((a, b) => a.navOrder - b.navOrder)
      .map((r) => r.slug);
    expect(nav).toEqual(["politics", "leadership", "policies", "opinion", "editorial"]);
  }, 60_000);

  it("is idempotent", async () => {
    await seed();
    const first = await sections();
    const postsAfterFirst = await db.$count(posts);
    await seed();
    expect(await sections()).toEqual(first);
    expect(await db.$count(posts)).toBe(postsAfterFirst);
  }, 120_000);

  it("hides an existing Branding section from the navigation without deleting it or its posts", async () => {
    const branding = await createCategory({
      name: "Branding",
      slug: "branding",
      inNav: true,
      navOrder: 5,
    });
    const author = await createAuthor();
    const kept = await createPost({
      title: "A Branding Story Kept Public",
      categoryId: branding.id,
      authorId: author.id,
    });
    await seed();
    const [row] = await db.select().from(categories).where(eq(categories.slug, "branding"));
    expect(row?.inNav).toBe(false);
    const [post] = await db.select().from(posts).where(eq(posts.id, kept.id));
    expect(post?.categoryId).toBe(branding.id);
    expect(post?.status).toBe("published");
  }, 60_000);

  it("points the Community and Picture News blocks at Community and Gallery", async () => {
    await seed();
    const rows = await sections();
    const ids = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
    const idOf = (slug: string) => ids.find((r) => r.slug === slug)?.id;
    const [settings] = await db.select().from(siteSettings);
    expect(rows.size).toBe(8);
    expect(settings?.communityCategoryId).toBe(idOf("community"));
    expect(settings?.pictureNewsCategoryId).toBe(idOf("gallery"));
  }, 60_000);
});
