import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { SEED } from "./seed-data";

const category = `/category/${SEED.bigCategory}`;

async function tipsFrom(source: string, stamp: string) {
  const db = e2eDb();
  try {
    const { rows } = await db.query(
      "select status, author_id, source from tips where source = $1 and message like $2",
      [source, `%${stamp}%`],
    );
    return rows as Array<{ status: string; author_id: string | null; source: string }>;
  } finally {
    await db.end();
  }
}

/** The signed form timestamp must be at least 3 s old (research.md R-07). */
const waitForSignature = (page: import("@playwright/test").Page) => page.waitForTimeout(3_200);

test.describe("US3 — tips (FR-022)", () => {
  test("the category 'Got a tip?' form stores a tip and confirms it", async ({ page }) => {
    const stamp = `e2e-tip-${Date.now()}`;
    await page.goto(category);
    const panel = page.locator("#tip");
    await panel.getByText("Send a tip", { exact: true }).first().click();
    await panel.getByLabel("Your message").fill(`The ferry timetable changes next week ${stamp}`);
    await waitForSignature(page);
    await panel.getByRole("button", { name: "Send a tip" }).click();
    await expect(page).toHaveURL(/\?tip=sent#tip$/);
    await expect(page.locator("#tip").getByRole("status")).toHaveText(/reached the newsroom/);
    expect(await tipsFrom(category, stamp)).toEqual([
      { status: "new", author_id: null, source: category },
    ]);
  });

  test("a too-fast submission is rejected with a plain message", async ({ page }) => {
    await page.goto(category);
    const panel = page.locator("#tip");
    await panel.getByText("Send a tip", { exact: true }).first().click();
    await panel.getByLabel("Your message").fill("This was submitted far too quickly.");
    await panel.getByRole("button", { name: "Send a tip" }).click();
    await expect(page).toHaveURL(/\?tip=invalid#tip$/);
    await expect(page.locator("#tip").getByRole("status")).toContainText("check your message");
  });
});

test.describe("US3 — tips without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the form posts and redirects back with the confirmation", async ({ page }) => {
    const stamp = `e2e-nojs-tip-${Date.now()}`;
    await page.goto(category);
    const panel = page.locator("#tip");
    await panel.getByText("Send a tip", { exact: true }).first().click();
    await panel.getByLabel("Your message").fill(`Road closure on Station Road ${stamp}`);
    await waitForSignature(page);
    await panel.getByRole("button", { name: "Send a tip" }).click();
    await expect(page).toHaveURL(/\?tip=sent#tip$/);
    expect(await tipsFrom(category, stamp)).toHaveLength(1);
  });
});
