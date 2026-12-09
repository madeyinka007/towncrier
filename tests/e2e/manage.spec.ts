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
    await form.getByLabel(/^Featured image/).fill("sample");
    await form.getByLabel("Image alt text").fill(`Photo for ${title}`);
  }
  await form.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/manage\/posts\/[0-9a-f-]{36}\?saved=1$/);
  await expect(page.getByRole("status").first()).toContainText("Saved.");
  return page.url().split("/manage/posts/")[1]!.split("?")[0]!;
}

test.describe("US2 manage posts", () => {
  test("create a draft, publish it, and readers see it (Q-04 steps 1–2)", async ({ page }) => {
    const title = unique("Publish");
    await createDraft(page, title);
    await expect(page.getByText("Draft", { exact: false }).first()).toBeVisible();
    await page
      .getByRole("form", { name: "Publish" })
      .getByRole("button", { name: "Publish" })
      .click();
    await expect(page).toHaveURL(/saved=1/);
    await expect(page.getByRole("link", { name: "View article" })).toBeVisible();
    // The route gate refreshes unknown URLs within 10 s (research.md R-15).
    await expect
      .poll(async () => (await page.request.get(`/article/${slugOf(title)}`)).status(), {
        timeout: 20_000,
      })
      .toBe(200);
    await page.goto(`/article/${slugOf(title)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await page.goto("/category/politics");
    await expect(page.getByRole("link", { name: title }).first()).toBeVisible();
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
    await formA.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(/saved=1/);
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
    await publish.getByRole("button", { name: "Publish" }).click();
    await expect(page).toHaveURL(/saved=1/);
    await expect(page.getByText(/Scheduled · goes live/)).toBeVisible();
    expect((await page.request.get(`/article/${slugOf(title)}`)).status()).toBe(404);

    // Unpublish, publish now, then archive.
    await page.getByRole("button", { name: "Unpublish (back to draft)" }).click();
    await expect(page).toHaveURL(/saved=1/);
    await page
      .getByRole("form", { name: "Publish" })
      .getByRole("button", { name: "Publish" })
      .click();
    await expect(page).toHaveURL(/saved=1/);
    const archive = page.getByRole("form", { name: "Archive" });
    await archive.getByLabel('Type "archive" to archive').fill("archive");
    await archive.getByRole("button", { name: "Archive" }).click();
    await expect(page).toHaveURL(/saved=1/);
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
