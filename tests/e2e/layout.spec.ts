import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

/** Constitution §5.4–§5.7: no horizontal scroll from 320px, skip link, visible focus. */
const PAGES = [
  "/",
  `/category/${SEED.bigCategory}`,
  `/article/${SEED.published}`,
  "/search?q=bank",
  "/privacy-policy",
  "/terms",
  `/topic/${SEED.bigTopic}`,
  `/tag/${SEED.bigTag}`,
  `/author/${SEED.author}`,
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

test.describe("US7 — site-wide header, menu and footer (feature 002)", () => {
  test("Subscribe in the header reaches a newsletter signup (scenario 1)", async ({ page }) => {
    await page.goto(`/article/${SEED.published}`);
    await page.getByRole("banner").getByRole("link", { name: "Subscribe" }).click();
    await expect(page).toHaveURL(/#subscribe$/);
    await expect(page.locator("#subscribe").getByLabel("Email address")).toBeVisible();
  });

  test("the menu marks Home and the current category (scenario 2)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Primary" });
    await expect(menu.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await page.goto(`/category/${SEED.bigCategory}`);
    await expect(menu.getByRole("link", { name: "Politics" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(menu.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  test("the menu lists exactly the five navigation sections, in order (feature 003 US1)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Primary" });
    const sections = menu.locator('ul a[href^="/category/"]');
    await expect(sections).toHaveText(SEED.navSections.map((s) => s.name));
    for (const { name, slug } of SEED.navSections) {
      await expect(menu.locator(`ul a[href="/category/${slug}"]`)).toHaveText(name);
    }
  });

  test("every section has its own page, in the navigation or not (feature 003 US1)", async ({
    request,
  }) => {
    for (const slug of [...SEED.navSections.map((s) => s.slug), ...SEED.otherSections]) {
      expect((await request.get(`/category/${slug}`)).status(), slug).toBe(200);
    }
  });

  test("only configured social profiles render; none are configured by default (scenario 3)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.locator('header a[href*="facebook"], footer a[href*="facebook"]'),
    ).toHaveCount(0);
  });

  test("footer shows recent news and the Privacy, Terms and Cookies links", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("heading", { name: "Recent news" })).toBeVisible();
    await expect(footer.locator('a[href^="/article/"]')).toHaveCount(3);
    const legal = footer.getByRole("navigation", { name: "Legal" });
    await expect(legal.getByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      "/privacy-policy",
    );
    await expect(legal.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    await expect(legal.getByRole("link", { name: "Cookies" })).toHaveAttribute(
      "href",
      "/privacy-policy#cookies",
    );
  });

  test("the Terms page shows the draft notice and the cookies anchor exists", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of Use" })).toBeVisible();
    await expect(page.getByRole("note")).toContainText("Draft");
    await page.goto("/privacy-policy#cookies");
    await expect(page.locator("#cookies")).toBeVisible();
  });

  test("the mobile drawer opens from the menu button at 375px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
