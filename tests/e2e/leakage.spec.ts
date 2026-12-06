import { expect, test } from "./fixtures";
import { accountsOn, signInByEmail, uniqueEmail } from "./accounts-helpers";
import { SEED } from "./seed-data";

/**
 * SC-009 (research.md R-26): one reader's account state never appears to another reader or to
 * anonymous visitors, and the markup outside the account slots is identical for everyone.
 */
test.skip(!accountsOn, "start the server with FEATURE_READER_ACCOUNTS=true to run these");
test.slow();

/** Page HTML with the per-reader parts removed, for comparison. */
async function publicMarkup(page: import("@playwright/test").Page, path: string): Promise<string> {
  await page.goto(path);
  return page.evaluate(() => {
    const clone = document.querySelector("main")!.cloneNode(true) as HTMLElement;
    clone
      .querySelectorAll(
        'form:has(input[name="postId"]), form:has(input[name="targetId"]), input[name="ts"]',
      )
      .forEach((el) => el.remove());
    // React streaming markers (Suspense boundaries, templates) differ by timing, not by reader.
    return (
      clone.innerHTML
        .replace(/<template[^>]*><\/template>/g, "")
        .replace(/<!--[^>]*-->/g, "")
        // React numbers form action references in render order.
        .replace(/\$ACTION_(REF_)?\d+/g, "$ACTION_n")
        .replace(/\s+/g, " ")
    );
  });
}

for (const path of [`/article/${SEED.published}`, `/topic/${SEED.bigTopic}`]) {
  test(`no reader data leaks between readers or to anonymous visitors: ${path}`, async ({
    browser,
  }) => {
    const emailA = uniqueEmail("leak-a");
    const a = await browser.newContext();
    const b = await browser.newContext();
    const anon = await browser.newContext();
    const pageA = await a.newPage();
    const pageB = await b.newPage();
    const pageAnon = await anon.newPage();
    await signInByEmail(pageA, emailA);
    await signInByEmail(pageB, uniqueEmail("leak-b"));
    // Reader A saves and follows so their state differs.
    await pageA.goto(`/article/${SEED.published}`);
    await pageA.getByRole("button", { name: "Save article" }).click();

    const [markupA, markupB, markupAnon] = [
      await publicMarkup(pageA, path),
      await publicMarkup(pageB, path),
      await publicMarkup(pageAnon, path),
    ];
    expect(markupB).toBe(markupA);
    expect(markupAnon).toBe(markupA);
    for (const html of [await pageB.content(), await pageAnon.content()]) {
      expect(html).not.toContain(emailA);
    }
    await Promise.all([a.close(), b.close(), anon.close()]);
  });
}
