import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { SEED } from "./seed-data";

const url = (slug: string) => `/article/${slug}`;

test.describe("US1 — read an article", () => {
  test("shows every part of a published article @smoke", async ({ page }) => {
    await page.goto(url(SEED.published));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(/Coalition Talks Resume/);
    const article = page.locator("main article").first();
    await expect(
      article.getByRole("link", { name: "Politics", exact: true }).first(),
    ).toBeVisible();
    await expect(article.locator("#byline")).toContainText("By");
    await expect(article.locator("time").first()).toHaveText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
    await expect(article.getByText(/\d+ min read/)).toBeVisible();
    await expect(article.locator("figure img").first()).toHaveAttribute("alt", /.+/);
    for (const tag of ["h2", "ul", "blockquote", "table", "pre"]) {
      await expect(article.locator(`.article-content ${tag}`).first()).toBeVisible();
    }
    await expect(article.getByRole("navigation", { name: "More articles" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Related stories" })).toBeVisible();
    // Feature 002 (FR-011, FR-017): tags and topics link to their own pages.
    await expect(article.locator('a[href^="/tag/"]').first()).toBeVisible();
    await expect(article.locator('a[href^="/search?tag="]')).toHaveCount(0);
  });

  test("US2 — the redesigned layout: standfirst, linked byline, caption, author box, sidebar", async ({
    page,
  }) => {
    await page.goto(url(SEED.published));
    const article = page.locator("main article").first();
    // Scenario 2: the seed gives this story a standfirst, shown under the headline.
    await expect(article.locator("header p")).toContainText("at a glance");
    const authorLink = article.locator("#byline").getByRole("link", { name: /Amara Okafor/i });
    await expect(authorLink).toHaveAttribute("href", "/author/amara-okafor");
    await expect(article.locator(":scope > figure figcaption")).toContainText("Photo:");
    // Scenario 3: the author box leads to the author page.
    const box = article.getByRole("region", { name: "About the author" });
    await box.getByRole("link", { name: /More from Amara/ }).click();
    await expect(page).toHaveURL(/\/author\/amara-okafor$/);
  });

  test("US2 — articles without a standfirst show the excerpt", async ({ page }) => {
    const db = e2eDb();
    let slug = "";
    try {
      const { rows } = await db.query(
        "select slug, excerpt from posts where standfirst is null and status = 'published' and published_at <= now() limit 1",
      );
      slug = rows[0].slug;
      await page.goto(url(slug));
      await expect(page.locator("main article header p")).toHaveText(rows[0].excerpt);
    } finally {
      await db.end();
    }
  });

  test("US2 — the sidebar has the newsletter, recent news and categories", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(url(SEED.published));
    const aside = page.locator("main aside");
    await expect(aside.getByRole("heading", { name: "The Morning Bell" })).toBeVisible();
    await expect(aside.getByRole("heading", { name: "Recent news" })).toBeVisible();
    await expect(aside.getByRole("link", { name: "Editorial", exact: true })).toBeVisible();
  });

  test("related stories never include the current article and are at most three", async ({
    page,
  }) => {
    await page.goto(url(SEED.published));
    const related = page.locator('section[aria-labelledby="related-heading"] h3 a');
    const count = await related.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(3);
    for (const href of await related.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      expect(href).not.toBe(url(SEED.published));
    }
  });

  test("drafts, future-dated and unknown slugs return 404", async ({ request }) => {
    for (const slug of [SEED.draft, SEED.future, "no-such-story", "BAD_slug"]) {
      const res = await request.get(url(slug), { maxRedirects: 0 });
      expect(res.status(), slug).toBe(404);
    }
  });

  test("archived articles return 410", async ({ request }) => {
    const res = await request.get(url(SEED.archived), { maxRedirects: 0 });
    expect(res.status()).toBe(410);
    expect(res.headers()["x-robots-tag"]).toBe("noindex");
  });

  test("a renamed article's old URL permanently redirects", async ({ request }) => {
    const db = e2eDb();
    try {
      await db.query(
        `insert into slug_redirects (from_slug, to_post_id)
         select 'e2e-old-coalition-slug', id from posts where slug = $1
         on conflict (from_slug) do nothing`,
        [SEED.published],
      );
    } finally {
      await db.end();
    }
    const res = await request.get(url("e2e-old-coalition-slug"), { maxRedirects: 0 });
    // The gate snapshot refreshes on a miss at most every 30s; retry briefly if needed.
    let status = res.status();
    for (let i = 0; status !== 308 && i < 35; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      status = (await request.get(url("e2e-old-coalition-slug"), { maxRedirects: 0 })).status();
    }
    expect(status).toBe(308);
  });

  test("no horizontal scroll at 320px and body text ≥ 14px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(url(SEED.published));
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const size = await page
      .locator(".article-content p")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(14);
  });
});
