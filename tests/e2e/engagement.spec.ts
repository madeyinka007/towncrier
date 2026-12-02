import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { SEED } from "./seed-data";

const article = `/article/${SEED.businessLead}`;

async function counts(slug: string) {
  const db = e2eDb();
  try {
    const { rows } = await db.query(
      "select id, like_count, view_count from posts where slug = $1",
      [slug],
    );
    return rows[0] as { id: string; like_count: number; view_count: number };
  } finally {
    await db.end();
  }
}

test.describe("US5 — like, share and views", () => {
  test("a like counts once, persists after reload, and can be undone @smoke", async ({ page }) => {
    await page.goto(article);
    const before = (await counts(SEED.businessLead)).like_count;
    const like = page.getByRole("button", { name: /^Liked? \d+ likes?$/ });
    await expect(like).toHaveAttribute("aria-pressed", "false");
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await counts(SEED.businessLead)).like_count).toBe(before + 1);
    await page.reload();
    await expect(page.getByRole("button", { name: /^Liked? \d+ likes?$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByRole("button", { name: /^Liked? \d+ likes?$/ }).click();
    await expect(page.getByRole("button", { name: /^Liked? \d+ likes?$/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect.poll(async () => (await counts(SEED.businessLead)).like_count).toBe(before);
  });

  test("rapid repeated likes from one visitor stay a single like", async ({ page }) => {
    await page.goto(article);
    const before = (await counts(SEED.businessLead)).like_count;
    const like = page.getByRole("button", { name: /^Liked? \d+ likes?$/ });
    await like.click();
    await like.click();
    await like.click();
    await expect(like).not.toHaveAttribute("aria-busy", "true");
    const after = (await counts(SEED.businessLead)).like_count;
    expect(after - before).toBeGreaterThanOrEqual(0);
    expect(after - before).toBeLessThanOrEqual(1);
    // Leave the post unliked for other tests.
    if ((await like.getAttribute("aria-pressed")) === "true") await like.click();
  });

  test("share links carry the canonical URL tagged as social traffic", async ({ page }) => {
    await page.goto(article);
    for (const [name, source] of [
      ["Share on Facebook", "facebook"],
      ["Share on X", "x"],
      ["Share on LinkedIn", "linkedin"],
      ["Share on WhatsApp", "whatsapp"],
      ["Share by email", "email"],
    ] as const) {
      const href = decodeURIComponent(
        (await page.getByRole("link", { name }).getAttribute("href")) ?? "",
      );
      expect(href, name).toContain(
        `/article/${SEED.businessLead}?utm_source=${source}&utm_medium=social`,
      );
    }
  });

  test.describe("as a regular browser", () => {
    // Headless Chromium's UA says "HeadlessChrome", which isbot (correctly) ignores (§8.4).
    test.use({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    });

    test("a view is counted after 5 seconds of reading, once per day", async ({ page }) => {
      const { view_count: before } = await counts(SEED.businessLead);
      await page.goto(article);
      await page.locator("#article-body").scrollIntoViewIfNeeded();
      await expect
        .poll(async () => (await counts(SEED.businessLead)).view_count, { timeout: 15_000 })
        .toBe(before + 1);
      await page.reload();
      await page.locator("#article-body").scrollIntoViewIfNeeded();
      await page.waitForTimeout(6_500);
      expect((await counts(SEED.businessLead)).view_count).toBe(before + 1);
    });
  });

  test("the view endpoint rejects bad origins, ignores bots and cookieless requests", async ({
    request,
    baseURL,
  }) => {
    const { id, view_count: before } = await counts(SEED.businessLead);
    const origin = new URL(baseURL as string).origin;
    const post = (headers: Record<string, string>, data: string) =>
      request.post("/api/views", { headers, data });
    expect(
      (
        await post(
          { origin: "https://evil.example", "content-type": "text/plain" },
          JSON.stringify({ postId: id }),
        )
      ).status(),
    ).toBe(403);
    expect((await post({ origin, "content-type": "text/plain" }, "not json")).status()).toBe(400);
    expect(
      (
        await post({ origin, "content-type": "text/plain" }, JSON.stringify({ postId: id }))
      ).status(),
    ).toBe(204); // no cookie
    expect(
      (
        await post(
          {
            origin,
            "content-type": "text/plain",
            "user-agent": "Googlebot/2.1",
            cookie: "tc_vid=3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a77",
          },
          JSON.stringify({ postId: id }),
        )
      ).status(),
    ).toBe(204);
    expect((await counts(SEED.businessLead)).view_count).toBe(before);
  });
});
