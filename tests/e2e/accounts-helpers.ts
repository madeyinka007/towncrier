import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

/** Release B E2E runs only against a server started with FEATURE_READER_ACCOUNTS=true. */
export const accountsOn = process.env.FEATURE_READER_ACCOUNTS === "true";

const OUTBOX = join(process.cwd(), ".data", "outbox");

/** The newest sign-in link emailed to `email` through the outbox transport (research.md R-27). */
export async function latestSignInLink(email: string): Promise<string> {
  let found: string | null = null;
  await expect
    .poll(
      async () => {
        const files = (await readdir(OUTBOX).catch(() => [] as string[])).sort().reverse();
        for (const file of files) {
          const message = JSON.parse(await readFile(join(OUTBOX, file), "utf8")) as {
            to: string;
            text: string;
          };
          if (message.to === email) {
            found = /https?:\/\/\S+\/sign-in\?token=[A-Za-z0-9_-]+/.exec(message.text)?.[0] ?? null;
            return found;
          }
        }
        return null;
      },
      { timeout: 10_000 },
    )
    .not.toBeNull();
  return found!;
}

/** Signs `page` in through the emailed link, starting from wherever it is now. */
export async function signInByEmail(page: Page, email: string): Promise<void> {
  if (!page.url().includes("/sign-in")) await page.goto("/sign-in");
  await page.locator("#sign-in-email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  const link = new URL(await latestSignInLink(email));
  await page.goto(`${link.pathname}${link.search}`);
  await page.getByRole("button", { name: "Sign in" }).click();
  // Wait for the post-sign-in redirect, which sets the session cookie.
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
}

export const uniqueEmail = (label: string) =>
  `e2e-${label}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.org`;
