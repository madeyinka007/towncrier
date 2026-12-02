import { expect, test } from "./fixtures";
import { e2eDb } from "./db";

test.describe("US2 — homepage", () => {
  test("renders the blocks in order with navigation from the database @smoke", async ({ page }) => {
    await page.goto("/");
    const headings = await page.locator("main h2").allTextContents();
    const order = [
      "Top Stories",
      "Latest",
      "Politics",
      "Business",
      "Policies",
      "Leadership",
      "Branding",
      "Featured Topics",
    ];
    const present = order.filter((h) =>
      headings.some((t) => t.trim().toLowerCase() === h.toLowerCase()),
    );
    expect(present).toEqual(order); // seed has content for every block except trending (no views yet)
    const indexes = present.map((h) =>
      headings.findIndex((t) => t.trim().toLowerCase() === h.toLowerCase()),
    );
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    const nav = page.getByRole("navigation", { name: "Primary" });
    for (const name of ["Politics", "Business", "Policies", "Leadership", "Branding"]) {
      // Server-rendered in the menu markup at every width (hidden behind the drawer on phones).
      await expect(nav.locator(`ul a[href="/category/${name.toLowerCase()}"]`)).toHaveText(name);
    }
  });

  test("hides blocks with no content (trending has no views in a fresh seed)", async ({ page }) => {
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
    await expect(page.getByRole("heading", { name: "Trending" })).toHaveCount(0);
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
});
