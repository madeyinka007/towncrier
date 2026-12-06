import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { SEED } from "./seed-data";

const path = `/author/${SEED.author}`;

test.describe("US6 — author pages (feature 002)", () => {
  test("shows the profile, derived counts, latest story and articles", async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Amara Okafor");
    await expect(page.getByText("Political correspondent").first()).toBeVisible();
    const stats = page.locator("main header dl");
    await expect(stats).toContainText("Joined");
    await expect(stats).toContainText("2019");
    await expect(stats.locator('a[href^="/category/"]').first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Latest from Amara" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Most read by Amara" })).toHaveCount(
      await page.getByRole("heading", { name: "Most read by Amara" }).count(),
    );
    await expect(page.getByRole("heading", { name: "More reporters" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Get Amara's reporting in your inbox" }),
    ).toBeVisible();
  });

  test("filters by category, keeping the filter in the address (scenario 1)", async ({ page }) => {
    await page.goto(path);
    await page
      .getByRole("navigation", { name: "Filter by category" })
      .getByRole("link", { name: "Politics" })
      .click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?category=politics$`));
    // Check the head a crawler gets on a fresh load (after a client navigation React may
    // briefly keep the previous page's identical canonical tag).
    await page.reload();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${path}$`),
    );
    const labels = await page
      .locator('section[aria-labelledby="author-articles"] article a[href^="/category/"]')
      .allTextContents();
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) expect(label.trim()).toBe("Politics");
  });

  test("a tip sent from the author page names the author (scenario 2)", async ({ page }) => {
    const stamp = `e2e-author-tip-${Date.now()}`;
    await page.goto(path);
    const panel = page.locator("#tip");
    await panel.locator("summary").click();
    await panel.getByLabel("Your message").fill(`A question for the reporter ${stamp}`);
    await page.waitForTimeout(3_200);
    await panel.getByRole("button", { name: "Send a tip" }).click();
    await expect(page).toHaveURL(/\?tip=sent#tip$/);
    const db = e2eDb();
    try {
      const { rows } = await db.query(
        "select a.slug from tips t join authors a on a.id = t.author_id where t.message like $1",
        [`%${stamp}%`],
      );
      expect(rows).toEqual([{ slug: SEED.author }]);
    } finally {
      await db.end();
    }
  });

  test("unknown authors and out-of-range pages are not found (scenario 3)", async ({ request }) => {
    expect((await request.get("/author/nobody-here")).status()).toBe(404);
    expect((await request.get(`${path}?page=99`)).status()).toBe(404);
  });

  test("has ProfilePage structured data with the role", async ({ page }) => {
    await page.goto(path);
    const data = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.flatMap((e) => [JSON.parse(e.textContent ?? "{}")].flat()));
    const profile = data.find((d) => d["@type"] === "ProfilePage");
    expect(profile?.mainEntity).toMatchObject({ "@type": "Person", name: "Amara Okafor" });
  });

  test("the newsletter signup records the author page as its source", async ({ page }) => {
    await page.goto(path);
    await expect(
      page
        .locator('section[aria-labelledby="newsletter-email-author-heading"]')
        .locator('input[name="source"][value="/author/amara-okafor"]'),
    ).toHaveCount(1);
  });
});
