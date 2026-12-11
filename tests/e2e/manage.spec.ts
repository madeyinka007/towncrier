import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { manageOn } from "./manage-helpers";

/**
 * Feature 003 management route, flag on (quickstart Q-04–Q-06). Run against a server started with
 * FEATURE_MANAGE_ROUTE=true and IMAGE_UPLOAD_TRANSPORT=fake (CI step "Manage route E2E").
 */
test.skip(!manageOn, "start the server with FEATURE_MANAGE_ROUTE=true to run these");
test.slow();

/** A valid 1×1 PNG; the fake upload transport turns it into a deterministic public_id. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const png = (name = "photo.png") => ({ name, mimeType: "image/png", buffer: PNG });

/** Runs a /manage action and waits for its redirect to a new `?saved=` URL (not the current one). */
async function saved(page: Page, act: () => Promise<void>, pattern = /[?&]saved=[0-9a-z]+$/) {
  const before = page.url();
  await act();
  await page.waitForURL((url) => url.toString() !== before && pattern.test(url.toString()));
}

const unique = (label: string) =>
  `E2E ${label} ${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function createDraft(
  page: Page,
  title: string,
  { image = true }: { image?: boolean } = {},
): Promise<string> {
  await page.goto("/manage/posts/new");
  const form = page.getByRole("form", { name: "Post details" });
  await form.getByLabel(/^Title/).fill(title);
  await form.getByLabel("Excerpt").fill(`Excerpt for ${title}.`);
  await form
    .getByLabel("Body (Markdown)")
    .fill(`First paragraph of ${title}.\n\nSecond paragraph.`);
  await form.getByLabel("Section").selectOption("politics");
  await form.getByLabel("Author").selectOption({ index: 1 });
  await form.getByLabel("Tags").fill("Elections, E2E");
  if (image) {
    await form.getByLabel("Image file").setInputFiles(png());
    await form.getByLabel(/Image alt text/).fill(`Photo for ${title}`);
  }
  await form.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/manage\/posts\/[0-9a-f-]{36}\?saved=[0-9a-z]+$/);
  await expect(page.getByRole("status").first()).toContainText("Saved.");
  return page.url().split("/manage/posts/")[1]!.split("?")[0]!;
}

test.describe("US2 manage posts", () => {
  test("create a draft, publish it, and readers see it (Q-04 steps 1–2)", async ({ page }) => {
    const title = unique("Publish");
    await createDraft(page, title);
    await expect(page.getByText("Draft", { exact: false }).first()).toBeVisible();
    await saved(page, () =>
      page.getByRole("form", { name: "Publish" }).getByRole("button", { name: "Publish" }).click(),
    );
    await expect(page.getByRole("link", { name: "View article" })).toBeVisible();
    // The route gate's snapshot is at most a minute old (FR-015, research.md R-15).
    await expect
      .poll(async () => (await page.request.get(`/article/${slugOf(title)}`)).status(), {
        timeout: 75_000,
        intervals: [3_000],
      })
      .toBe(200);
    await page.goto(`/article/${slugOf(title)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await page.goto("/category/politics");
    await expect(page.getByRole("link", { name: title }).first()).toBeVisible();
  });

  test("excerpt and alt text are optional: taken from the body and the title", async ({ page }) => {
    const title = unique("Defaults");
    await page.goto("/manage/posts/new");
    const form = page.getByRole("form", { name: "Post details" });
    await form.getByLabel(/^Title/).fill(title);
    await form
      .getByLabel("Body (Markdown)")
      .fill(`The **council** met on ${title}.\n\nSecond paragraph.`);
    await form.getByLabel("Section").selectOption("politics");
    await form.getByLabel("Author").selectOption({ index: 1 });
    await form.getByLabel("Tags").fill("E2E");
    await form.getByLabel("Image file").setInputFiles(png());
    await form.getByRole("button", { name: "Create draft" }).click();
    await expect(page).toHaveURL(/\/manage\/posts\/[0-9a-f-]{36}\?saved=[0-9a-z]+$/);
    const saved = page.getByRole("form", { name: "Post details" });
    await expect(saved.getByLabel("Excerpt")).toHaveValue(
      `The council met on ${title}. Second paragraph.`,
    );
    await expect(saved.getByLabel(/Image alt text/)).toHaveValue(title);
  });

  test("publishing is refused while required fields are missing, naming them (FR-010)", async ({
    page,
  }) => {
    await createDraft(page, unique("NoImage"), { image: false });
    await page
      .getByRole("form", { name: "Publish" })
      .getByRole("button", { name: "Publish" })
      .click();
    const alert = page.getByRole("form", { name: "Publish" }).getByRole("alert");
    await expect(alert).toContainText("featured_image");
    await expect(alert).toContainText("featured_image_alt");
  });

  test("a save from a stale tab is refused and keeps what was typed (FR-016)", async ({
    page,
    context,
  }) => {
    const id = await createDraft(page, unique("Conflict"));
    const tabB = await context.newPage();
    await tabB.goto(`/manage/posts/${id}`);
    await page.goto(`/manage/posts/${id}`);
    const formA = page.getByRole("form", { name: "Post details" });
    await formA.getByLabel(/^Title/).fill("Saved first in tab A");
    await saved(page, () => formA.getByRole("button", { name: "Save changes" }).click());
    const formB = tabB.getByRole("form", { name: "Post details" });
    await formB.getByLabel(/^Title/).fill("Typed in tab B");
    await formB.getByRole("button", { name: "Save changes" }).click();
    await expect(formB.getByRole("alert")).toContainText("changed since you opened it");
    await expect(formB.getByLabel(/^Title/)).toHaveValue("Typed in tab B");
    await tabB.close();
  });

  test("schedule, then archive: the address answers 404 before and 410 after (Q-04 5–6)", async ({
    page,
  }) => {
    const title = unique("Schedule");
    await createDraft(page, title);
    const publish = page.getByRole("form", { name: "Publish" });
    const later = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const local = new Date(later.getTime() - later.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
    await publish.getByLabel("Publish time").fill(local);
    await saved(page, () => publish.getByRole("button", { name: "Publish" }).click());
    await expect(page.getByText(/Scheduled · goes live/)).toBeVisible();
    expect((await page.request.get(`/article/${slugOf(title)}`)).status()).toBe(404);

    // Unpublish, publish now, then archive.
    await saved(page, () =>
      page.getByRole("button", { name: "Unpublish (back to draft)" }).click(),
    );
    await saved(page, () =>
      page.getByRole("form", { name: "Publish" }).getByRole("button", { name: "Publish" }).click(),
    );
    const archive = page.getByRole("form", { name: "Archive" });
    await archive.getByLabel('Type "archive" to archive').fill("archive");
    await saved(page, () => archive.getByRole("button", { name: "Archive" }).click());
    // Known URLs: the route gate's snapshot is at most a minute old (FR-015, research.md R-15).
    await expect
      .poll(async () => (await page.request.get(`/article/${slugOf(title)}`)).status(), {
        timeout: 75_000,
        intervals: [5_000],
      })
      .toBe(410);

    await page.goto(page.url().split("?")[0]!);
    await page.getByRole("link", { name: "History" }).click();
    await expect(page).toHaveURL(/\/manage\/changes\?entity=post/);
    const actions = page.locator("tbody tr td:nth-child(3)");
    await expect(actions).toHaveCount(5);
    expect(await actions.allTextContents()).toEqual(
      expect.arrayContaining(["create", "schedule", "unpublish", "publish", "archive"]),
    );
  });

  test("the post list filters by status and title", async ({ page }) => {
    const title = unique("Listed");
    await createDraft(page, title);
    await page.goto(`/manage/posts?status=draft&q=${encodeURIComponent(title)}`);
    await expect(page.getByRole("link", { name: title })).toBeVisible();
    await page.goto(`/manage/posts?status=published&q=${encodeURIComponent(title)}`);
    await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  });

  test("every change is logged with the web source and no raw IP", async ({ page }) => {
    const id = await createDraft(page, unique("Logged"));
    const db = e2eDb();
    try {
      const { rows } = await db.query(
        "SELECT source, ip_hash FROM content_changes WHERE entity = 'post' AND entity_id = $1",
        [id],
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].source).toBe("manage");
      expect(rows[0].ip_hash).toMatch(/^[0-9a-f]{64}$/);
    } finally {
      await db.end();
    }
  });
});

test.describe("US3 manage sections, tags and comments", () => {
  test("reorder the navigation and see it on the public site (Q-05 step 1)", async ({ page }) => {
    await page.goto("/manage/categories");
    const form = page.getByRole("form", { name: "Navigation order" });
    const position = (name: string) => form.getByLabel(name, { exact: true });
    // Swap Opinion (4) and Editorial (5), then swap back so other suites see the seed order.
    await position("Opinion").fill("5");
    await position("Editorial").fill("4");
    await saved(page, () => form.getByRole("button", { name: "Save order" }).click());
    await page.goto("/");
    const nav = page
      .getByRole("navigation", { name: "Primary" })
      .locator('ul a[href^="/category/"]');
    await expect(nav).toHaveText(["Politics", "Leadership", "Policies", "Editorial", "Opinion"]);
    await page.goto("/manage/categories");
    await position("Opinion").fill("4");
    await position("Editorial").fill("5");
    await saved(page, () => form.getByRole("button", { name: "Save order" }).click());
  });

  test("a section with posts cannot be deleted (Q-05 step 2)", async ({ page }) => {
    await page.goto("/manage/categories");
    await page.getByRole("table").getByRole("link", { name: "Politics", exact: true }).click();
    const form = page.getByRole("form", { name: "Delete section" });
    await form.getByLabel(/Type "delete"/).fill("delete");
    await form.getByRole("button", { name: "Delete section" }).click();
    await expect(form.getByRole("alert")).toContainText(/Move its \d+ posts/);
    expect((await page.request.get("/category/politics")).status()).toBe(200);
  });

  test("a new section can be added to the navigation and deleted while empty", async ({ page }) => {
    const name = `Zed ${Date.now().toString(36)}`;
    await page.goto("/manage/categories/new");
    const form = page.getByRole("form", { name: "Section details" });
    await form.getByLabel(/^Name/).fill(name);
    await form.getByRole("button", { name: "Create section" }).click();
    await expect(page).toHaveURL(/\/manage\/categories\/[0-9a-f-]{36}\?saved=[0-9a-z]+$/);
    const remove = page.getByRole("form", { name: "Delete section" });
    await remove.getByLabel(/Type "delete"/).fill("delete");
    await remove.getByRole("button", { name: "Delete section" }).click();
    await expect(page).toHaveURL(/\/manage\/categories\?saved=[0-9a-z]+$/);
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  });

  test("merging a tag redirects its page and duplicates are refused (Q-05 steps 3–4)", async ({
    page,
  }) => {
    const name = `Merge Me ${Date.now().toString(36)}`;
    await page.goto("/manage/tags/new");
    const form = page.getByRole("form", { name: "Tag details" });
    await form.getByLabel(/^Name/).fill(name);
    await saved(page, () => form.getByRole("button", { name: "Create tag" }).click());
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    // A duplicate name in a different case is refused.
    await page.goto("/manage/tags/new");
    await form.getByLabel(/^Name/).fill(name.toUpperCase());
    await form.getByRole("button", { name: "Create tag" }).click();
    await expect(form.getByText("already exists").first()).toBeVisible();

    await page.goto(`/manage/tags?q=${encodeURIComponent(name)}`);
    await page.getByRole("link", { name }).click();
    const merge = page.getByRole("form", { name: "Merge tag" });
    await merge.getByLabel(/Merge into/).selectOption({ label: "Photography" });
    await merge.getByLabel(/Type "merge"/).fill("merge");
    await saved(page, () => merge.getByRole("button", { name: "Merge" }).click());
    await expect
      .poll(
        async () => {
          const r = await page.request.get(`/tag/${slug}`, { maxRedirects: 0 });
          return `${r.status()} ${r.headers().location ?? ""}`;
        },
        { timeout: 30_000 },
      )
      .toMatch(/^308 .*\/tag\/photography$/);
  });

  test("approving a pending comment shows it on the article (FR-014)", async ({ page }) => {
    const db = e2eDb();
    const body = `A reader comment to approve ${Date.now()}`;
    let slug = "";
    try {
      const post = await db.query(
        "SELECT id, slug FROM posts WHERE status = 'published' AND published_at <= now() ORDER BY published_at DESC LIMIT 1",
      );
      slug = post.rows[0].slug;
      await db.query(
        `INSERT INTO comments (post_id, author_name, body, body_hash, status, ip_hash)
         VALUES ($1, 'E2E Reader', $2, $3, 'pending', $4)`,
        [post.rows[0].id, body, "c".repeat(64), "d".repeat(64)],
      );
    } finally {
      await db.end();
    }
    await page.goto("/manage/comments");
    const item = page.getByRole("listitem").filter({ hasText: body });
    await item.getByRole("button", { name: "Approve" }).click();
    await expect(page).toHaveURL(/\/manage\/comments\?status=pending&saved=[0-9a-z]+$/);
    await expect(page.getByText(body)).toHaveCount(0);
    await page.goto(`/article/${slug}`);
    await expect(page.getByText(body)).toBeVisible();
  });
});

test.describe("US4 image uploads", () => {
  test("a featured image is uploaded with the post and shown on the article (Q-06)", async ({
    page,
  }) => {
    const title = unique("Upload");
    const id = await createDraft(page, title);
    const field = page.getByRole("group", { name: "Featured image" });
    await expect(field.getByText("Current picture")).toBeVisible();
    await expect(field.locator('img[src*="fake-"]')).toBeAttached();
    await saved(page, () =>
      page.getByRole("form", { name: "Publish" }).getByRole("button", { name: "Publish" }).click(),
    );
    await expect
      .poll(async () => (await page.request.get(`/article/${slugOf(title)}`)).status(), {
        timeout: 75_000,
        intervals: [3_000],
      })
      .toBe(200);
    await page.goto(`/article/${slugOf(title)}`);
    await expect(page.locator('main img[src*="fake-"]').first()).toBeAttached();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("a renamed text file is refused and the typed fields are kept (FR-021, US4 4)", async ({
    page,
  }) => {
    await page.goto("/manage/posts/new");
    const form = page.getByRole("form", { name: "Post details" });
    const title = unique("Rejected");
    await form.getByLabel(/^Title/).fill(title);
    await form.getByLabel("Excerpt").fill("Kept after a failed upload.");
    await form.getByLabel("Body (Markdown)").fill("Body text.");
    await form.getByLabel("Section").selectOption("politics");
    await form.getByLabel("Author").selectOption({ index: 1 });
    await form.getByLabel("Image file").setInputFiles({
      name: "holiday.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("This is a text file pretending to be a photo."),
    });
    await form.getByLabel(/Image alt text/).fill("Alt");
    await form.getByRole("button", { name: "Create draft" }).click();
    // Shown in the summary at the top and next to the field.
    await expect(form.getByText("not a JPG, PNG, WebP or AVIF image").first()).toBeVisible();
    await expect(form.getByLabel(/^Title/)).toHaveValue(title);
    await expect(form.getByLabel("Excerpt")).toHaveValue("Kept after a failed upload.");
  });

  test("an image over 10 MB is refused for its size (Q-06 step 2)", async ({ page }) => {
    await page.goto("/manage/images");
    const form = page.getByRole("form", { name: "Upload a body image" });
    // Only the PNG signature, then padding: the browser cannot decode (so cannot shrink) it, so
    // the full 10.4 MB reaches the server, which must refuse it for size.
    const big = Buffer.alloc(Math.round(10.4 * 1024 * 1024));
    PNG.copy(big, 0, 0, 8);
    await form
      .getByLabel("Image file")
      .setInputFiles({ name: "huge.png", mimeType: "image/png", buffer: big });
    await form.getByLabel(/^Alt text/).fill("Too big");
    await form.getByRole("button", { name: "Upload" }).click();
    // Refused in the browser the moment it is chosen; the server's own 10 MB check is covered by
    // src/server/integrations/cloudinary.test.ts.
    await expect(form.getByText(/images can be up to 10 MB/)).toBeVisible({ timeout: 30_000 });
  });

  test("a body image gives a snippet that renders as a figure; unused uploads can be deleted", async ({
    page,
  }) => {
    await page.goto("/manage/images");
    const form = page.getByRole("form", { name: "Upload a body image" });
    // Different bytes from the featured-image PNG so this upload has its own public_id.
    const other = Buffer.concat([PNG, Buffer.from(`-${Date.now()}`)]);
    await form
      .getByLabel("Image file")
      .setInputFiles({ name: "chart.png", mimeType: "image/png", buffer: other });
    await form.getByLabel(/^Alt text/).fill("A chart of council spending");
    await form.getByRole("button", { name: "Upload" }).click();
    const snippet = form.getByLabel("Uploaded. Paste this into a post body:");
    await expect(snippet).toHaveValue(
      /^!\[A chart of council spending\]\(cloudinary:towncrier\/local\/fake-[0-9a-f]+\)$/,
    );
    const markdown = await snippet.inputValue();
    const publicId = markdown.match(/cloudinary:([^)]+)\)/)![1]!;

    // Unused: listed, and can be deleted.
    await page.goto("/manage/images");
    await expect(page.getByText(publicId)).toBeVisible();
    const remove = page.getByRole("form", { name: `Delete ${publicId}` });
    await remove.getByLabel(/Type "delete"/).fill("delete");
    await remove.getByRole("button", { name: "Delete image" }).click();
    await expect(page).toHaveURL(/\/manage\/images\?saved=[0-9a-z]+$/);
    await expect(page.getByText(publicId)).toHaveCount(0);

    // Used in a body: the article shows it as a figure.
    const title = unique("Figure");
    await createDraft(page, title);
    const post = page.getByRole("form", { name: "Post details" });
    await post
      .getByLabel("Body (Markdown)")
      .fill(`Intro paragraph.\n\n${markdown}\n\nAfter the chart.`);
    await saved(page, () => post.getByRole("button", { name: "Save changes" }).click());
    await saved(page, () =>
      page.getByRole("form", { name: "Publish" }).getByRole("button", { name: "Publish" }).click(),
    );
    await expect
      .poll(async () => (await page.request.get(`/article/${slugOf(title)}`)).status(), {
        timeout: 75_000,
        intervals: [3_000],
      })
      .toBe(200);
    await page.goto(`/article/${slugOf(title)}`);
    await expect(page.locator("figure img[alt='A chart of council spending']")).toBeAttached();
  });
});

test.describe("post body editor", () => {
  test("toolbar formats the selection, shortcuts work, and Preview renders it as readers see it", async ({
    page,
  }) => {
    await page.goto("/manage/posts/new");
    const body = page.getByLabel("Body (Markdown)");
    await body.fill("Council budget");
    await body.selectText();
    await page
      .getByRole("toolbar", { name: "Formatting" })
      .getByRole("button", { name: "Heading", exact: true })
      .click();
    await expect(body).toHaveValue("## Council budget");

    // macOS End scrolls without moving the caret, so place it explicitly.
    await body.evaluate((el: HTMLTextAreaElement) =>
      el.setSelectionRange(el.value.length, el.value.length),
    );
    await body.pressSequentially("\n\nSpending rose sharply");
    await body.evaluate((el: HTMLTextAreaElement) => {
      const start = el.value.indexOf("sharply");
      el.setSelectionRange(start, start + "sharply".length);
    });
    await body.press(process.platform === "darwin" ? "Meta+b" : "Control+b");
    await expect(body).toHaveValue("## Council budget\n\nSpending rose **sharply**");

    await page.getByRole("button", { name: "Preview" }).click();
    await expect(body).toBeHidden();
    const preview = page.locator(".article-content");
    await expect(preview.getByRole("heading", { level: 2, name: "Council budget" })).toBeVisible();
    await expect(preview.locator("strong")).toHaveText("sharply");
    await page.getByRole("button", { name: "Write" }).click();
    await expect(body).toBeVisible();
  });

  test("Image uploads to the library and inserts the snippet at the cursor", async ({ page }) => {
    await page.goto("/manage/posts/new");
    const body = page.getByLabel("Body (Markdown)");
    await body.fill("Before the chart.");
    await body.evaluate((el: HTMLTextAreaElement) =>
      el.setSelectionRange(el.value.length, el.value.length),
    );
    await page
      .getByRole("toolbar", { name: "Formatting" })
      .getByRole("button", { name: "Image" })
      .click();
    const panel = page.getByRole("group", { name: "Insert an image" });
    const other = Buffer.concat([PNG, Buffer.from(`-editor-${Date.now()}`)]);
    await panel
      .getByLabel("Image file")
      .setInputFiles({ name: "chart.png", mimeType: "image/png", buffer: other });
    await panel.getByLabel("Alt text").fill("Spending by department");
    await panel.getByRole("button", { name: "Upload and insert" }).click();
    await expect(body).toHaveValue(
      /^Before the chart\.\n\n!\[Spending by department\]\(cloudinary:towncrier\/[a-z]+\/[^)]+\)\n\n$/,
    );
    await expect(panel).toHaveCount(0);
  });
});

test.describe("image field", () => {
  test("shows the chosen picture's details, refuses other formats at once, and can remove and undo", async ({
    page,
  }) => {
    await page.goto("/manage/posts/new");
    const field = page.getByRole("group", { name: "Featured image" });
    await expect(field.getByText("Drag a picture here, or click to choose one")).toBeVisible();

    // A GIF is refused the moment it is chosen, before any upload.
    await field.getByLabel("Image file").setInputFiles({
      name: "animation.gif",
      mimeType: "image/gif",
      buffer: Buffer.from("GIF89a"),
    });
    await expect(field.getByRole("alert")).toContainText("isn't a JPG, PNG, WebP or AVIF image");

    // A PNG shows its name, dimensions and size, and a warning that it is small for this spot.
    await field.getByLabel("Image file").setInputFiles(png("council.png"));
    await expect(field.getByText("council.png")).toBeVisible();
    await expect(field.getByText(/1 × 1 px/)).toBeVisible();
    await expect(field.getByText(/at least 1200 px looks sharpest/)).toBeVisible();
    await expect(field.getByRole("alert")).toHaveCount(0);

    // Saved: the field now shows the current picture, which can be removed and restored.
    const title = unique("ImageField");
    const form = page.getByRole("form", { name: "Post details" });
    await form.getByLabel(/^Title/).fill(title);
    await form.getByLabel("Excerpt").fill("Excerpt.");
    await form.getByLabel("Body (Markdown)").fill("Body.");
    await form.getByLabel("Section").selectOption("politics");
    await form.getByLabel("Author").selectOption({ index: 1 });
    await form.getByLabel(/Image alt text/).fill("A council photo");
    await saved(page, () => form.getByRole("button", { name: "Create draft" }).click());
    await expect(field.getByText("Current picture")).toBeVisible();
    await field.getByRole("button", { name: "Remove" }).click();
    await expect(
      field.getByText("The current picture will be removed when you save."),
    ).toBeVisible();
    await field.getByRole("button", { name: "Undo remove" }).click();
    await expect(field.getByText("Current picture")).toBeVisible();

    // Removing and saving clears the picture from the post.
    await field.getByRole("button", { name: "Remove" }).click();
    await saved(page, () => form.getByRole("button", { name: "Save changes" }).click());
    await expect(field.getByText("Drag a picture here, or click to choose one")).toBeVisible();
  });
});

test.describe("post save feedback", () => {
  test("a refused save shows a focused summary at the top and keeps ticked topics; topics are tick-boxes", async ({
    page,
  }) => {
    const topic = `Topic ${Date.now().toString(36)}`;
    await page.goto("/manage/topics/new");
    const topicForm = page.getByRole("form", { name: "Topic details" });
    await topicForm.getByLabel(/^Name/).fill(topic);
    await saved(page, () => topicForm.getByRole("button", { name: "Create topic" }).click());

    await page.goto("/manage/posts/new");
    const form = page.getByRole("form", { name: "Post details" });
    await form.getByLabel(/^Title/).fill(unique("Feedback"));
    await form.getByLabel(/^Address/).fill("Not A Valid Address!");
    await form.getByLabel("Excerpt").fill("Excerpt.");
    await form.getByLabel("Body (Markdown)").fill("Body.");
    await form.getByLabel("Section").selectOption("politics");
    await form.getByLabel("Author").selectOption({ index: 1 });
    await form.getByRole("group", { name: "Topics" }).getByLabel(topic).check();
    await form.getByRole("button", { name: "Create draft" }).click();

    const summary = form.getByRole("alert").filter({ hasText: "This wasn't saved" });
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("link")).toHaveCount(1);
    await expect(form.getByRole("group", { name: "Topics" }).getByLabel(topic)).toBeChecked();

    await form.getByLabel(/^Address/).fill("");
    await saved(page, () => form.getByRole("button", { name: "Create draft" }).click());
    await expect(
      page
        .getByRole("form", { name: "Post details" })
        .getByRole("group", { name: "Topics" })
        .getByLabel(topic),
    ).toBeChecked();
  });
});
