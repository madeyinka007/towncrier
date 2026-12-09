import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

const cat = `/category/${SEED.bigCategory}`;

test.describe("US2 — category pages", () => {
  test("lists 12 newest posts with real pagination links", async ({ page }) => {
    await page.goto(cat);
    await expect(page.locator("h1")).toHaveText("Politics");
    const cards = page.locator('section[aria-labelledby="category-latest"] article h3 a');
    await expect(cards).toHaveCount(12);
    const pager = page.getByRole("navigation", { name: "Politics pages" });
    await expect(pager.getByRole("link", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(pager.getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "href",
      `${cat}?page=2`,
    );
  });

  test("page 2 holds the remainder, has a unique title and self-canonical", async ({ page }) => {
    await page.goto(`${cat}?page=2`);
    const count = await page
      .locator('section[aria-labelledby="category-latest"] article h3 a')
      .count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(12);
    await expect(page).toHaveTitle("Politics — Page 2 | Towncrier");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/category\/politics\?page=2$/,
    );
  });

  test("?page=1 redirects (308); out-of-range or malformed pages 404", async ({ request }) => {
    const one = await request.get(`${cat}?page=1`, { maxRedirects: 0 });
    expect(one.status()).toBe(308);
    expect(one.headers().location).toMatch(/\/category\/politics$/);
    for (const q of ["999", "abc", "0", "-1"]) {
      expect((await request.get(`${cat}?page=${q}`, { maxRedirects: 0 })).status(), q).toBe(404);
    }
    expect((await request.get("/category/does-not-exist")).status()).toBe(404);
  });

  test("mobile drawer opens, closes on Escape and restores focus @smoke", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(cat);
    const trigger = page.getByRole("button", { name: "Open menu" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Menu" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Editorial" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test.describe("US3 — the redesigned category page (feature 002)", () => {
  const path = `/category/${SEED.bigCategory}`;

  test("shows top story tiles and comment counts on each story", async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("region", { name: /Top .* stories/ }).locator("a")).toHaveCount(3);
    await expect(
      page.locator('section[aria-labelledby="category-latest"] article').first(),
    ).toContainText(/\d+ comments?/);
  });

  test("sorting by Most read keeps the order in links and canonicalises to newest (scenario 1)", async ({
    page,
  }) => {
    await page.goto(path);
    await page
      .getByRole("navigation", { name: "Sort" })
      .getByRole("link", { name: "Most read" })
      .click();
    await expect(page).toHaveURL(/\?sort=most-read$/);
    // Check the head a crawler gets on a fresh load (after a client navigation React may
    // briefly keep the previous page's identical canonical tag).
    await page.reload();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${path}$`),
    );
    const next = page
      .getByRole("navigation", { name: /pages$/ })
      .getByRole("link", { name: "Page 2" });
    await expect(next).toHaveAttribute("href", `${path}?sort=most-read&page=2`);
  });

  test("the sidebar search returns results from this category only (scenario 2)", async ({
    page,
  }) => {
    await page.goto(path);
    await page.getByLabel("Search Politics").fill("election");
    await page.getByLabel("Search Politics").press("Enter");
    await expect(page).toHaveURL(/\/search\?category=politics&q=election/);
    const cards = page.getByRole("region", { name: "Search results" }).locator("article");
    await expect(cards.first()).toBeVisible();
    for (const label of await cards.locator('a[href^="/category/"]').allTextContents()) {
      expect(label.trim()).toBe("Politics");
    }
  });
});
