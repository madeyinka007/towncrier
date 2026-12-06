import { expect, test } from "./fixtures";
import { e2eDb } from "./db";

/** Block headings in the order FR-005 requires (Trending only shows once there are views). */
const ORDER = [
  "What's new",
  "Community",
  "Highlights",
  "Latest news",
  "Most read",
  "Tags",
  "Hot topics",
];

test.describe("US1 — the redesigned homepage (feature 002)", () => {
  test("renders the blocks in the design's order with navigation from the database @smoke", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Just in" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Top stories" })).toBeVisible();
    const headings = (await page.locator("main h2").allTextContents()).map((t) => t.trim());
    const present = ORDER.filter((h) => headings.includes(h));
    // Most read needs views; every other block has seed content.
    expect(present).toEqual(ORDER.filter((h) => h !== "Most read" || headings.includes(h)));
    const indexes = present.map((h) => headings.indexOf(h));
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.locator('ul a[href="/"]')).toHaveText("Home");
    for (const name of ["Politics", "Business", "Policies", "Leadership", "Branding"]) {
      await expect(nav.locator(`ul a[href="/category/${name.toLowerCase()}"]`)).toHaveText(name);
    }
  });

  test("the ticker links every headline and stops moving under reduced motion (scenario 2)", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const ticker = page.getByRole("region", { name: "Just in" });
    const links = ticker.locator('a[href^="/article/"]');
    await expect(links.first()).toBeVisible();
    // The duplicate copy for the loop is hidden from assistive tech and keyboard.
    expect(await ticker.locator("ul:not([aria-hidden]) a").count()).toBeGreaterThan(0);
    const animation = await ticker
      .locator(".ticker-track")
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe("none");
  });

  test("Highlights links work without JavaScript, and every slide's story is reachable (scenario 3)", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    const slides = page.locator('[data-highlights] article[aria-roledescription="slide"]');
    const count = await slides.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(slides.nth(i).locator('h3 a[href^="/article/"]')).toHaveCount(1);
    }
    await context.close();
  });

  test("Latest news pages: page 2 is noindex, ?page=1 redirects, out of range is 404 (scenario 4)", async ({
    page,
    request,
  }) => {
    await page.goto("/?page=2");
    await expect(page.getByRole("heading", { name: "Latest news" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const first = await request.get("/?page=1", { maxRedirects: 0 });
    expect(first.status()).toBe(308);
    expect(first.headers().location).toMatch(/\/$/);
    const missing = await request.get("/?page=999");
    expect(missing.status()).toBe(404);
  });

  test("hides blocks with no content (scenario 5: no trending without views)", async ({ page }) => {
    const db = e2eDb();
    try {
      const { rows } = await db.query(
        "select count(*)::int as n from post_view_events where view_date >= current_date - 7",
      );
      test.skip(rows[0].n > 0, "views exist; trending is expected to show");
    } finally {
      await db.end();
    }
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Trending this week" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Most read" })).toHaveCount(0);
  });

  test("tags and hot topics link to their pages (FR-010, FR-017)", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("list", { name: "Tags" }).locator('a[href^="/tag/"]').first(),
    ).toBeVisible();
    const topic = page
      .locator('section[aria-labelledby="hot-topics-heading"] a[href^="/topic/"]')
      .first();
    await expect(topic).toContainText(/\d+ posts?/);
  });

  test("navigation order follows the database after a revalidation, no redeploy", async ({
    page,
    request,
    baseURL,
  }) => {
    const db = e2eDb();
    try {
      await db.query("update categories set nav_order = 99 where slug = 'politics'");
      const res = await request.post(`${baseURL}/api/revalidate`, {
        headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` },
        data: { tags: ["nav"] },
      });
      expect(res.status()).toBe(200);
      // Revalidation is stale-while-revalidate: the next request may still be stale (research R-09).
      await expect(async () => {
        await page.goto("/");
        const items = await page
          .getByRole("navigation", { name: "Primary" })
          .locator("ul a")
          .allTextContents();
        expect(items.at(-1)?.trim()).toBe("Politics");
      }).toPass({ timeout: 10_000 });
    } finally {
      await db.query("update categories set nav_order = 1 where slug = 'politics'");
      await request.post(`${baseURL}/api/revalidate`, {
        headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` },
        data: { tags: ["nav"] },
      });
      await db.end();
    }
  });

  test("stacks side columns below the main content at 375px without horizontal scroll (scenario 6)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
