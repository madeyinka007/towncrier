import { expect, test } from "./fixtures";
import { accountsOn, latestSignInLink, signInByEmail, uniqueEmail } from "./accounts-helpers";
import { SEED } from "./seed-data";

const article = `/article/${SEED.published}`;

test.describe("US8 — reader accounts are off by default (R-19)", () => {
  test.skip(accountsOn, "accounts are enabled on this server");

  test("sign-in, account and auth routes return 404 and no Login link renders", async ({
    page,
    request,
  }) => {
    for (const path of ["/sign-in", "/account", "/account/saved", "/auth/google/callback"]) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
    await page.goto(article);
    await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Save article/ })).toHaveCount(0);
  });
});

test.describe("US8 — reader accounts, saved articles and following", () => {
  test.skip(!accountsOn, "start the server with FEATURE_READER_ACCOUNTS=true to run these");
  test.slow();

  test("signed-out Save → sign in by emailed link → back on the article, saved (scenario 1)", async ({
    page,
  }) => {
    const email = uniqueEmail("save");
    await page.goto(article);
    await page.getByRole("button", { name: "Save article" }).click();
    await expect(page).toHaveURL(/\/sign-in\?next=%2Farticle%2F.+&intent=/);
    await page.locator("#sign-in-email").fill(email);
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

    const link = new URL(await latestSignInLink(email));
    // B3: loading the link only shows a confirm button; reloading it is safe.
    await page.goto(`${link.pathname}${link.search}`);
    await page.reload();
    await expect(page.getByText(/Sign in to Towncrier as/)).toBeVisible();
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(new RegExp(`${article}$`));
    await expect(page.getByRole("button", { name: "Saved" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.goto("/account/saved");
    await expect(page.locator(`a[href="${article}"]`).first()).toBeVisible();

    // B5: the same link can't be used twice.
    await page.goto(`${link.pathname}${link.search}`);
    await expect(page.getByText(/expired or has already been used/)).toBeVisible();
  });

  test("the check-your-inbox answer is the same for new and known emails (FR-025)", async ({
    page,
  }) => {
    const email = uniqueEmail("known");
    await signInByEmail(page, email);
    await page.context().clearCookies();
    for (const address of [email, uniqueEmail("unknown")]) {
      await page.goto("/sign-in");
      await page.locator("#sign-in-email").fill(address);
      await page.getByRole("button", { name: "Email me a sign-in link" }).click();
      await expect(page).toHaveURL(/\/sign-in\?sent=1$/);
    }
  });

  test("follow a topic and an author; the feed and a second browser agree (scenarios 2–3, SC-008)", async ({
    page,
    browser,
  }) => {
    const email = uniqueEmail("follow");
    await signInByEmail(page, email);
    await page.goto(`/topic/${SEED.bigTopic}`);
    await page.getByRole("button", { name: "Follow topic" }).click();
    await expect(page.getByRole("button", { name: "Following" })).toBeVisible();
    await page.goto(`/author/${SEED.author}`);
    await page.getByRole("button", { name: "Follow", exact: true }).click();
    await expect(page.getByRole("button", { name: "Following" })).toBeVisible();

    await page.goto("/account/following");
    await expect(page.getByRole("link", { name: "Cost of Living" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Amara Okafor" })).toBeVisible();
    const feed = page.locator('section[aria-labelledby="feed-heading"] article h3 a');
    const hrefs = await feed.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(new Set(hrefs).size).toBe(hrefs.length);

    const second = await browser.newContext();
    const other = await second.newPage();
    await signInByEmail(other, email);
    await other.goto("/account/following");
    await expect(other.getByRole("link", { name: "Cost of Living" })).toBeVisible();
    await second.close();
  });

  test("account pages are private and noindex (FR-026)", async ({ page, request }) => {
    await signInByEmail(page, uniqueEmail("headers"));
    const response = await page.goto("/account");
    expect(response?.headers()["cache-control"]).toBe("private, no-store");
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    expect((await request.get("/account", { maxRedirects: 0 })).status()).toBe(307);
  });

  test("a cross-site POST to the delete-account action is rejected and changes nothing (§11.3)", async ({
    page,
  }) => {
    await signInByEmail(page, uniqueEmail("csrf"));
    await page.goto("/account");
    // React renders the real action id into the form for progressive enhancement.
    const actionField = await page
      .locator('form:has(button:has-text("Delete my account")) input[name^="$ACTION_ID_"]')
      .getAttribute("name");
    const actionId = actionField!.replace("$ACTION_ID_", "");
    // Sent with the reader's own cookies, but from another site's Origin.
    const response = await page.context().request.post("/account", {
      headers: { origin: "https://evil.example", "next-action": actionId },
      multipart: { confirm: "delete" },
      maxRedirects: 0,
    });
    expect(response.status()).not.toBe(303);
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  });

  test("deleting the account signs out and leaves nothing behind (scenario 5)", async ({
    page,
  }) => {
    const email = uniqueEmail("delete");
    await signInByEmail(page, email);
    await page.goto("/account");
    await page.getByLabel('Type "delete" to confirm').fill("delete");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page).toHaveURL(/\/\?account=deleted$/);
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await page.goto("/account");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
  });
});

test.describe("US8 — Save and Follow without JavaScript (FR-029)", () => {
  test.skip(!accountsOn, "start the server with FEATURE_READER_ACCOUNTS=true to run these");
  test.use({ javaScriptEnabled: false });

  test("Save posts and redirects to sign-in with a signed intent", async ({ page }) => {
    await page.goto(article);
    await page.getByRole("button", { name: "Save article" }).click();
    await expect(page).toHaveURL(/\/sign-in\?next=.+&intent=/);
  });
});
