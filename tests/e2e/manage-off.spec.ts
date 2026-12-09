import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { manageOn, managePaths } from "./manage-helpers";

/**
 * Feature 003 SC-002 / FR-007a (quickstart Q-02): with FEATURE_MANAGE_ROUTE off, the management
 * route does not exist. Every page and every Server Action POST answers 404 and nothing is written.
 */
test.describe("management route is off by default", () => {
  test.skip(manageOn, "the management route is enabled on this server");

  test("every /manage page answers 404 and is never indexed", async ({ request }) => {
    for (const path of managePaths()) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
    }
  });

  test("Server Action POSTs to /manage answer 404 and write nothing", async ({ request }) => {
    const db = e2eDb();
    try {
      const count = async () =>
        Number((await db.query("SELECT count(*) AS n FROM content_changes")).rows[0].n);
      const before = await count();
      for (const path of managePaths()) {
        const response = await request.post(path, {
          headers: {
            // Any action id: the route must not reach action dispatch at all.
            "Next-Action": "0".repeat(42),
            Origin: new URL(path, test.info().project.use.baseURL).origin,
            "Content-Type": "multipart/form-data; boundary=x",
          },
          data: '--x\r\nContent-Disposition: form-data; name="name"\r\n\r\nx\r\n--x--\r\n',
        });
        expect(response.status(), path).toBe(404);
      }
      expect(await count()).toBe(before);
    } finally {
      await db.end();
    }
  });

  test("no public page links to /manage", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('a[href^="/manage"]')).toHaveCount(0);
  });
});
