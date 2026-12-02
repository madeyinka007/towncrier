import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { findPublicPostBySlug } from "@/server/queries/posts";
import { findRedirectTarget } from "@/server/queries/redirects";
import { findTagsForPost } from "@/server/queries/taxonomy";
import { ConflictError, NotFoundError, ValidationError } from "@/server/services/errors";
import {
  archivePost,
  importPost,
  publishPost,
  restorePost,
  setFeatured,
  unpublishPost,
} from "@/server/services/publishing";
import { postFrontMatter } from "@/server/services/publishing-schemas";
import { closeTestPools, createAuthor, createCategory, createTopic, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(closeTestPools);

async function world() {
  await createCategory({ name: "Business", slug: "business" });
  await createCategory({ name: "Politics", slug: "politics" });
  await createAuthor({ name: "Jane Doe", slug: "jane-doe" });
  await createTopic("Cost of Living");
}

const fm = (patch: Record<string, unknown> = {}) =>
  postFrontMatter.parse({
    title: "Central Bank Holds Rates Steady",
    excerpt: "Rates unchanged.",
    category: "business",
    author: "jane-doe",
    featured_image: "towncrier/local/bank",
    featured_image_alt: "Bank building",
    tags: ["Inflation", "Interest Rates"],
    topics: ["Cost of Living"],
    ...patch,
  });

describe("import", () => {
  it("creates a draft with derived slug, word count, tag_text, tags and topics", async () => {
    await world();
    const { post, tags } = await importPost({ frontMatter: fm(), body: "One two three four." });
    expect(post).toMatchObject({
      slug: "central-bank-holds-rates-steady",
      status: "draft",
      wordCount: 4,
      tagText: "Inflation Interest Rates",
    });
    expect((await findTagsForPost(post.id)).map((t) => t.name)).toEqual([
      "Inflation",
      "Interest Rates",
    ]);
    expect(tags).toEqual(
      expect.arrayContaining(["posts", `post:${post.id}`, `category:${post.categoryId}`]),
    );
    expect(await findPublicPostBySlug(post.slug)).toBeNull();
  });

  it("updates in place on re-import (upsert by slug) and replaces tags", async () => {
    await world();
    const a = await importPost({ frontMatter: fm(), body: "v1" });
    const b = await importPost({ frontMatter: fm({ tags: ["Rates"] }), body: "version two text" });
    expect(b.post.id).toBe(a.post.id);
    expect(b.post.wordCount).toBe(3);
    expect((await findTagsForPost(a.post.id)).map((t) => t.name)).toEqual(["Rates"]);
  });

  it("rejects unknown category, author or topic and writes nothing", async () => {
    await world();
    await expect(
      importPost({ frontMatter: fm({ category: "nope", topics: ["Missing Topic"] }), body: "x" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await findPublicPostBySlug("central-bank-holds-rates-steady")).toBeNull();
  });
});

describe("publish lifecycle", () => {
  it("draft → published now makes it public", async () => {
    await world();
    const { post } = await importPost({ frontMatter: fm(), body: "Body." });
    await publishPost(post.slug);
    expect(await findPublicPostBySlug(post.slug)).not.toBeNull();
  });

  it("publish --at future stores published + future published_at, hidden until then; never 'scheduled'", async () => {
    await world();
    const { post } = await importPost({ frontMatter: fm(), body: "Body." });
    const at = new Date(Date.now() + 60_000);
    const { post: scheduled } = await publishPost(post.slug, at);
    expect(scheduled.status).toBe("published");
    expect(scheduled.publishedAt?.getTime()).toBe(at.getTime());
    expect(await findPublicPostBySlug(post.slug)).toBeNull();
  });

  it("refuses to publish without image, alt text or tags, naming each field", async () => {
    await world();
    const { post } = await importPost({
      frontMatter: fm({ featured_image: undefined, featured_image_alt: undefined, tags: [] }),
      body: "x",
    });
    const err = await publishPost(post.slug).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as Error).message).toContain("featured_image, featured_image_alt, tags");
  });

  it("unpublish → 404; archive → hidden; restore → draft; guards reject wrong states", async () => {
    await world();
    const { post } = await importPost({ frontMatter: fm(), body: "Body." });
    await expect(unpublishPost(post.slug)).rejects.toBeInstanceOf(ConflictError); // draft
    await publishPost(post.slug);
    await unpublishPost(post.slug);
    expect(await findPublicPostBySlug(post.slug)).toBeNull();
    await publishPost(post.slug);
    const archived = await archivePost(post.slug);
    expect(archived.post.status).toBe("archived");
    await expect(publishPost(post.slug)).rejects.toBeInstanceOf(ConflictError); // must restore first
    expect((await restorePost(post.slug)).post.status).toBe("draft");
    await expect(restorePost(post.slug)).rejects.toBeInstanceOf(ConflictError);
    await expect(publishPost("missing-slug")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("toggles featured", async () => {
    await world();
    const { post } = await importPost({ frontMatter: fm(), body: "x" });
    expect((await setFeatured(post.slug, true)).post.isFeatured).toBe(true);
  });
});

describe("slug changes (constitution §9.5)", () => {
  it("renaming a published post adds a 308 redirect from the old slug", async () => {
    await world();
    const { post } = await importPost({ frontMatter: fm(), body: "x" });
    await publishPost(post.slug);
    const renamed = await importPost({
      frontMatter: fm({ slug: "bank-holds-rates" }),
      body: "x",
      renameFrom: post.slug,
    });
    expect(renamed.post.id).toBe(post.id);
    expect(renamed.summary.join(" ")).toContain("redirect");
    expect(await findRedirectTarget(post.slug)).toBe("bank-holds-rates");
  });

  it("renaming a never-published draft needs no redirect", async () => {
    await world();
    const { post } = await importPost({ frontMatter: fm(), body: "x" });
    const renamed = await importPost({
      frontMatter: fm({ slug: "new-draft-slug" }),
      body: "x",
      renameFrom: post.slug,
    });
    expect(renamed.summary.join(" ")).not.toContain("redirect");
    expect(await findRedirectTarget(post.slug)).toBeNull();
  });

  it("refuses to rename onto a slug that is already used", async () => {
    await world();
    await importPost({ frontMatter: fm({ title: "Other Story" }), body: "x" });
    const { post } = await importPost({ frontMatter: fm(), body: "x" });
    await expect(
      importPost({ frontMatter: fm({ slug: "other-story" }), body: "x", renameFrom: post.slug }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
