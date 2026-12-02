import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

/** Constitution §5.4–§5.7: no horizontal scroll from 320px, skip link, visible focus. */
const PAGES = [
  "/",
  `/category/${SEED.bigCategory}`,
  `/article/${SEED.published}`,
  "/search?q=bank",
  "/privacy-policy",
  "/no-such-page",
];

test.describe("layout and keyboard", () => {
  for (const path of PAGES) {
    test(`no horizontal scroll at 320px: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("the first Tab reaches a visible 'Skip to content' link that moves focus to main", async ({
    page,
  }) => {
    await page.goto(`/article/${SEED.published}`);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });

  test("focused controls show a visible outline", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const style = getComputedStyle(el);
      return { width: parseFloat(style.outlineWidth), style: style.outlineStyle };
    });
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThanOrEqual(2);
  });

  test("reduced motion disables transitions", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const duration = await page
      .locator("main a")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
    expect(duration).toBeLessThan(0.01);
  });

  test("articles still render when Cloudinary is down; image slots keep their size (SC-013)", async ({
    page,
  }) => {
    await page.route(/res\.cloudinary\.com/, (route) => route.abort());
    await page.goto(`/article/${SEED.published}`);
    await expect(page.locator("h1")).toHaveText(/Coalition Talks Resume/);
    await expect(page.locator(".article-content p").first()).toBeVisible();
    const box = await page.locator("main article figure").first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThan(100);
  });
});
