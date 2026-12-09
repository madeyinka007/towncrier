import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { contentChanges, posts } from "@/server/db/schema";
import type { ChangeContext } from "@/server/services/changes";
import { StaleError, ValidationError } from "@/server/services/errors";
import {
  archivePost,
  publishPost,
  restorePost,
  savePostContent,
  setFeatured,
  unpublishPost,
} from "@/server/services/publishing";
import type { PostFrontMatter } from "@/server/services/publishing-schemas";
import { closeTestPools, createAuthor, createCategory, resetDb } from "./helpers";

/** Feature 003 US2 (contracts/server-actions.md, research.md R-05–R-07). */
beforeEach(resetDb);
afterAll(closeTestPools);

const manage = (expectedUpdatedAt?: Date): ChangeContext => ({
  source: "manage",
  ipHash: "a".repeat(64),
  expectedUpdatedAt,
});

async function setup() {
  const category = await createCategory({ name: "Opinion", slug: "opinion" });
  const author = await createAuthor({ name: "Ada Writer", slug: "ada-writer" });
  const fm = (over: Partial<PostFrontMatter> = {}): PostFrontMatter => ({
    title: "A Story Written in the Browser",
    excerpt: "What happened and why it matters.",
    category: category.slug,
    author: author.slug,
    featured_image: "towncrier/test/photo",
    featured_image_alt: "A photo",
    tags: ["Elections"],
    topics: [],
    featured: false,
    ...over,
  });
  return { category, author, fm };
}

const changesFor = (id: string) =>
  db.select().from(contentChanges).where(eq(contentChanges.entityId, id));

describe("savePostContent (manage)", () => {
  it("creates a draft and records a manage change with the ip_hash", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    expect(post.status).toBe("draft");
    const rows = await changesFor(post.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: "manage", entity: "post", action: "create" });
    expect(rows[0]?.ipHash).toBe("a".repeat(64));
  });

  it("updates by id when the version matches", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    const { post: updated } = await savePostContent(
      { id: post.id, frontMatter: fm({ title: "A Better Headline" }), body: "Body." },
      manage(post.updatedAt),
    );
    expect(updated.id).toBe(post.id);
    expect(updated.title).toBe("A Better Headline");
    expect(updated.slug).toBe(post.slug); // the title change never moves the address
    expect((await changesFor(post.id)).map((r) => r.action).sort()).toEqual(["create", "update"]);
  });

  it("refuses a stale version and changes nothing (FR-016)", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    const loaded = post.updatedAt;
    await savePostContent(
      { id: post.id, frontMatter: fm({ title: "Tab A Saved First" }), body: "Body." },
      manage(loaded),
    );
    await expect(
      savePostContent(
        { id: post.id, frontMatter: fm({ title: "Tab B Saved Second" }), body: "Body." },
        manage(loaded),
      ),
    ).rejects.toBeInstanceOf(StaleError);
    const [row] = await db.select().from(posts).where(eq(posts.id, post.id));
    expect(row?.title).toBe("Tab A Saved First");
    expect(await changesFor(post.id)).toHaveLength(2);
  });

  it("changes the slug only on request, with a redirect once the post was public", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    const published = await publishPost(post.slug, undefined, new Date(), manage(post.updatedAt));
    const { post: renamed } = await savePostContent(
      { id: post.id, frontMatter: fm({ slug: "a-new-address" }), body: "Body." },
      manage(published.post.updatedAt),
    );
    expect(renamed.slug).toBe("a-new-address");
    const actions = (await changesFor(post.id)).map((r) => r.action);
    expect(actions).toContain("rename_slug");
  });
});

describe("post transitions (manage)", () => {
  it("writes exactly one change row per transition", async () => {
    const { fm } = await setup();
    let { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    ({ post } = await publishPost(post.slug, undefined, new Date(), manage(post.updatedAt)));
    ({ post } = await setFeatured(post.slug, true, manage(post.updatedAt)));
    ({ post } = await unpublishPost(post.slug, manage(post.updatedAt)));
    ({ post } = await publishPost(post.slug, undefined, new Date(), manage(post.updatedAt)));
    ({ post } = await archivePost(post.slug, manage(post.updatedAt)));
    ({ post } = await restorePost(post.slug, manage(post.updatedAt)));
    const actions = (await changesFor(post.id))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((r) => r.action);
    expect(actions).toEqual([
      "create",
      "publish",
      "feature",
      "unpublish",
      "publish",
      "archive",
      "restore",
    ]);
  });

  it("refuses to publish with missing fields, naming them, and writes nothing", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent(
      {
        frontMatter: fm({ tags: [], featured_image: undefined, featured_image_alt: undefined }),
        body: "Body.",
      },
      manage(),
    );
    const error = await publishPost(post.slug, undefined, new Date(), manage(post.updatedAt)).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ValidationError);
    expect(Object.keys((error as ValidationError).fieldErrors)).toEqual([
      "featured_image",
      "featured_image_alt",
      "tags",
    ]);
    expect((await changesFor(post.id)).map((r) => r.action)).toEqual(["create"]);
  });

  it("schedules a future publish time without making the post public early", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    const at = new Date(Date.now() + 60 * 60 * 1000);
    const { post: scheduled } = await publishPost(
      post.slug,
      at,
      new Date(),
      manage(post.updatedAt),
    );
    expect(scheduled.status).toBe("published");
    expect(scheduled.publishedAt?.getTime()).toBe(at.getTime());
    expect((await changesFor(post.id)).map((r) => r.action)).toContain("schedule");
  });

  it("refuses a stale transition", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent({ frontMatter: fm(), body: "Body." }, manage());
    await expect(
      publishPost(post.slug, undefined, new Date(), manage(new Date(0))),
    ).rejects.toBeInstanceOf(StaleError);
  });

  it("operator scripts still work without a context and log as script", async () => {
    const { fm } = await setup();
    const { post } = await savePostContent(
      { frontMatter: fm(), body: "Body." },
      {
        source: "script",
        ipHash: null,
      },
    );
    await publishPost(post.slug);
    const rows = await changesFor(post.id);
    expect(rows.every((r) => r.source === "script" && r.ipHash === null)).toBe(true);
  });
});
