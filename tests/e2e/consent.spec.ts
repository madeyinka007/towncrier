import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * US8 — requires a production build with NEXT_PUBLIC_GA_MEASUREMENT_ID set (CI sets G-E2ETEST01).
 * Google's script is stubbed so nothing is ever sent to Google; assertions read dataLayer.
 */
async function stubGoogle(page: Page) {
  const external: string[] = [];
  await page.route(/googletagmanager\.com|google-analytics\.com/, async (route) => {
    external.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/javascript", body: "" });
  });
  return external;
}

const dataLayer = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((a) =>
      Array.from(a),
    ),
  );

test.describe("US8 — privacy and analytics consent", () => {
  test.beforeEach(async ({ request }) => {
    const html = await (await request.get("/")).text();
    test.skip(!html.includes("googletagmanager.com/gtag/js"), "build has no GA measurement ID");
  });

  test("first visit: banner shown, every signal denied, no GA cookies or hits @smoke", async ({
    page,
    context,
  }) => {
    const external = await stubGoogle(page);
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Cookie consent" })).toBeVisible();
    const layer = await dataLayer(page);
    expect(layer).toContainEqual([
      "consent",
      "default",
      expect.objectContaining({
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      }),
    ]);
    const cookies = await context.cookies();
    expect(cookies.some((c) => c.name.startsWith("_ga"))).toBe(false);
    expect(external.some((u) => u.includes("/g/collect"))).toBe(false);
  });

  test("accept: consent updates and engagement events are recorded without personal data", async ({
    page,
    context,
  }) => {
    await stubGoogle(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("region", { name: "Cookie consent" })).toBeHidden();
    expect((await context.cookies()).find((c) => c.name === "tc_consent")?.value).toBe("granted");
    expect(await dataLayer(page)).toContainEqual([
      "consent",
      "update",
      expect.objectContaining({ analytics_storage: "granted", ad_storage: "denied" }),
    ]);
    await page.goto("/search?q=central+bank");
    await expect
      .poll(async () => JSON.stringify(await dataLayer(page)))
      .toContain('"search",{"search_term":"central bank"}');
    expect(JSON.stringify(await dataLayer(page))).not.toMatch(/@|tc_vid/);
  });

  test("decline: nothing is sent, and the choice is remembered", async ({ page, context }) => {
    await stubGoogle(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Decline" }).click();
    expect((await context.cookies()).find((c) => c.name === "tc_consent")?.value).toBe("denied");
    await page.goto("/search?q=central+bank");
    await page.waitForLoadState("networkidle");
    expect(JSON.stringify(await dataLayer(page))).not.toContain('"search"');
    await page.reload();
    await expect(page.getByRole("region", { name: "Cookie consent" })).toHaveCount(0);
    // Anonymous likes/views still work without analytics: the visitor cookie is set regardless.
    expect((await context.cookies()).some((c) => c.name === "tc_vid" && c.httpOnly)).toBe(true);
  });

  test("cookie settings reopens the banner", async ({ page }) => {
    await stubGoogle(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Decline" }).click();
    await page.getByRole("button", { name: "Cookie settings" }).click();
    await expect(page.getByRole("region", { name: "Cookie consent" })).toBeVisible();
  });
});

test("the privacy policy lists every cookie, retention and how to request deletion", async ({
  page,
}) => {
  await page.goto("/privacy-policy");
  await expect(page.locator("h1")).toHaveText("Privacy Policy");
  const table = page.locator("table");
  for (const name of ["tc_vid", "tc_consent", "_ga"]) await expect(table).toContainText(name);
  await expect(page.getByText(/deleted after 90 days/)).toBeVisible();
  await expect(page.getByRole("link", { name: /@/ })).toHaveAttribute("href", /^mailto:/);
});
