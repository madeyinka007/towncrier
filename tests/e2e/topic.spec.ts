import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

const path = `/topic/${SEED.bigTopic}`;

test.describe("US4 — topic pages (feature 002)", () => {
  test("shows the description, post count, update date and stories (scenario 1)", async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cost of Living");
    const header = page.locator("main header").first();
    await expect(page.getByText("Prices, wages and household budgets.")).toBeVisible();
    await expect(header.getByText(/^\d+ posts$/)).toBeVisible();
    await expect(header.locator("time")).toHaveText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
    const stories = page.locator('section[aria-labelledby="topic-stories-heading"] article');
    await expect(stories).toHaveCount(12);
  });

  test("features the editor's key story first", async ({ page }) => {
    await page.goto(path);
    const key = page.locator('section[aria-labelledby="key-stories-heading"] article').first();
    await expect(key.locator(`h3 a[href="/article/${SEED.keyStory}"]`)).toBeVisible();
  });

  test("sort and pagination keep the order; variants point at the canonical newest page", async ({
    page,
  }) => {
    await page.goto(path);
    await page
      .getByRole("navigation", { name: "Sort" })
      .getByRole("link", { name: "Oldest" })
      .click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?sort=oldest$`));
    // Check the head a crawler gets on a fresh load (after a client navigation React may
    // briefly keep the previous page's identical canonical tag).
    await page.reload();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${path}$`),
    );
    await page.getByRole("link", { name: "Page 2" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?sort=oldest&page=2$`));
  });

  test("unknown or empty topics and out-of-range pages are not found (scenario 3)", async ({
    request,
  }) => {
    expect((await request.get("/topic/no-such-topic")).status()).toBe(404);
    expect((await request.get(`${path}?page=99`)).status()).toBe(404);
    const first = await request.get(`${path}?page=1`, { maxRedirects: 0 });
    expect(first.status()).toBe(308);
  });

  test("has CollectionPage and BreadcrumbList structured data", async ({ page }) => {
    await page.goto(path);
    const types = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) =>
        els.flatMap((e) => [JSON.parse(e.textContent ?? "{}")].flat()).map((d) => d["@type"]),
      );
    expect(types).toEqual(expect.arrayContaining(["CollectionPage", "BreadcrumbList"]));
  });

  test("shows other hot topics, tags in this topic and the Share your story panel", async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Other hot topics" })).toBeVisible();
    await expect(
      page
        .getByRole("list", { name: /Tags in Cost of Living/ })
        .locator('a[href^="/tag/"]')
        .first(),
    ).toBeVisible();
    await expect(page.locator("#tip")).toContainText("Share your story");
  });

  test("no Follow button while reader accounts are off", async ({ page }) => {
    test.skip(
      process.env.FEATURE_READER_ACCOUNTS === "true",
      "accounts are enabled on this server",
    );
    await page.goto(path);
    await expect(page.getByRole("button", { name: /Follow/ })).toHaveCount(0);
  });

  test("reaches every story without JavaScript at 375px with no horizontal scroll", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 375, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(path);
    await expect(page.getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "href",
      `${path}?page=2`,
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await context.close();
  });
});
