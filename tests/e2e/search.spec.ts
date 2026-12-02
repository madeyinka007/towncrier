import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

test.describe("US3 — search, tags and topics", () => {
  test("a title word ranks its article first; results have a shareable URL @smoke", async ({
    page,
  }) => {
    await page.goto("/search");
    await page.getByRole("searchbox", { name: "Search articles" }).fill("Coalition cabinet");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/search\?q=Coalition\+cabinet/);
    await expect(page.locator("h1")).toHaveText("Results for “Coalition cabinet”");
    await expect(page.locator("main article h2 a").first()).toHaveAttribute(
      "href",
      `/article/${SEED.published}`,
    );
    // Same URL in a fresh page gives the same first result.
    const again = await page.context().newPage();
    await again.goto(page.url());
    await expect(again.locator("main article h2 a").first()).toHaveAttribute(
      "href",
      `/article/${SEED.published}`,
    );
    await again.close();
  });

  test("no matches shows a friendly message", async ({ page }) => {
    await page.goto("/search?q=xylophonequartz");
    await expect(
      page.getByText("No articles matched “xylophonequartz”. Try different or fewer words."),
    ).toBeVisible();
  });

  test("a tag pill on an article lists only articles with that tag", async ({ page }) => {
    await page.goto(`/article/${SEED.businessLead}`);
    const pill = page.locator('a[href="/search?tag=inflation"]').first();
    await pill.click();
    await expect(page).toHaveURL(/\/search\?tag=inflation$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Articles tagged Inflation" }),
    ).toBeVisible();
    await expect(page.locator("h1:visible")).toHaveCount(1); // prior routes stay hidden in <Activity>
    const hrefs = await page
      .locator("main article h2 a")
      .evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs).toContain(`/article/${SEED.businessLead}`);
  });

  test("topic links list articles in that topic", async ({ page }) => {
    await page.goto("/search?topic=elections-2027");
    await expect(page.locator("h1")).toHaveText("Articles in topic Elections 2027");
    expect(await page.locator("main article").count()).toBeGreaterThan(0);
  });

  test("queries over 100 characters are cut to 100", async ({ page }) => {
    const long = `${"inflation ".repeat(15)}tail`;
    await page.goto(`/search?q=${encodeURIComponent(long)}`);
    await expect(page.getByRole("searchbox", { name: "Search articles" })).toHaveValue(
      long.replace(/\s+/g, " ").trim().slice(0, 100).trim(),
    );
  });

  test("drafts and future-dated articles never appear", async ({ page }) => {
    await page.goto("/search?q=draft+analysis+budget+forecasts");
    await expect(page.locator(`a[href="/article/${SEED.draft}"]`)).toHaveCount(0);
    await page.goto("/search?q=scheduled+preview+election+debate");
    await expect(page.locator(`a[href="/article/${SEED.future}"]`)).toHaveCount(0);
  });

  test("search pages are noindex, follow", async ({ page }) => {
    await page.goto("/search?q=bank");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex.*follow/);
  });
});
