import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

const cat = `/category/${SEED.bigCategory}`;

test.describe("US2 — category pages", () => {
  test("lists 12 newest posts with real pagination links", async ({ page }) => {
    await page.goto(cat);
    await expect(page.locator("h1")).toHaveText("Politics");
    const cards = page.locator("main article h2 a");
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
    const count = await page.locator("main article h2 a").count();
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
    await expect(dialog.getByRole("link", { name: "Business" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});
