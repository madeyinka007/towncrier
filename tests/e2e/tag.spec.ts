import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

const path = `/tag/${SEED.bigTag}`;
const cards = (page: import("@playwright/test").Page) =>
  page.locator(`section[aria-label="Stories tagged Parliament"] article`);

test.describe("US5 — tag pages (feature 002)", () => {
  test("shows the name, count, latest date, related tags and stories", async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("#Parliament");
    const header = page.locator("main header").first();
    await expect(header.getByText(/^\d+ posts$/)).toBeVisible();
    await expect(header.locator("time")).toHaveText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
    await expect(
      header.getByRole("list", { name: "Related tags" }).locator('a[href^="/tag/"]').first(),
    ).toBeVisible();
    await expect(cards(page)).toHaveCount(9);
    await expect(page.getByRole("heading", { name: "Part of these hot topics" })).toBeVisible();
  });

  test("Load more appends the next stories and moves focus to them (scenario 1, JS)", async ({
    page,
  }) => {
    await page.goto(path);
    await page.getByRole("link", { name: "Load more" }).click();
    await expect(cards(page)).toHaveCount(16);
    await expect(page.getByRole("group", { name: /More stories, batch 1/ })).toBeFocused();
    await expect(page.getByText("Showing 16 of 16 posts")).toBeVisible();
    await expect(page.getByRole("link", { name: "Load more" })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  });

  test("sort chips keep the order and point search engines at the newest page", async ({
    page,
  }) => {
    await page.goto(path);
    await page
      .getByRole("navigation", { name: "Sort by" })
      .getByRole("link", { name: "Most read" })
      .click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?sort=most-read$`));
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("link", { name: "Load more" })).toHaveAttribute(
      "href",
      `${path}?sort=most-read&page=2`,
    );
  });

  test("unknown or empty tags are not found (scenario 3)", async ({ request }) => {
    expect((await request.get("/tag/no-such-tag")).status()).toBe(404);
    expect((await request.get(`${path}?page=9`)).status()).toBe(404);
  });

  test("has CollectionPage structured data", async ({ page }) => {
    await page.goto(path);
    const types = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) =>
        els.flatMap((e) => [JSON.parse(e.textContent ?? "{}")].flat()).map((d) => d["@type"]),
      );
    expect(types).toContain("CollectionPage");
  });
});

test.describe("US5 — Load more without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the button is a link to the next page (scenario 1, SC-006)", async ({ page }) => {
    await page.goto(path);
    await page.getByRole("link", { name: "Load more" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?page=2$`));
    await expect(cards(page)).toHaveCount(7);
  });
});
