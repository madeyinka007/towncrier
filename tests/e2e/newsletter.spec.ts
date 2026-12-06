import { execFileSync } from "node:child_process";
import { expect, test } from "./fixtures";
import { e2eDb } from "./db";

const stamp = Date.now().toString(36);
const email = (n: string) => `e2e-${n}-${stamp}@example.org`;

async function rowsFor(like: string) {
  const db = e2eDb();
  try {
    const { rows } = await db.query(
      "select email, status, source from newsletter_subscribers where lower(email) like $1",
      [like.toLowerCase()],
    );
    return rows as Array<{ email: string; status: string; source: string }>;
  } finally {
    await db.end();
  }
}

test.afterAll(async () => {
  const db = e2eDb();
  try {
    await db.query("delete from newsletter_subscribers where email like $1", [
      `e2e-%-${stamp}@example.org`,
    ]);
  } finally {
    await db.end();
  }
});

const box = (page: import("@playwright/test").Page) => page.locator("#newsletter");

test.describe("US7 — newsletter", () => {
  test("any capitalisation gives the same message and one lowercased row @smoke", async ({
    page,
  }) => {
    const addr = email("case");
    for (const variant of [addr.toUpperCase(), addr]) {
      await page.goto("/");
      await box(page).getByRole("textbox", { name: "Email address" }).fill(variant);
      await box(page).getByRole("button", { name: "Subscribe" }).click();
      await expect(box(page).getByRole("status")).toHaveText("Thanks — you're subscribed.");
    }
    expect(await rowsFor(addr)).toEqual([{ email: addr, status: "active", source: "/" }]);
  });

  test("an unsubscribed address is reactivated", async ({ page }) => {
    const addr = email("reactivate");
    await page.goto("/");
    await box(page).getByRole("textbox", { name: "Email address" }).fill(addr);
    await box(page).getByRole("button", { name: "Subscribe" }).click();
    await expect(box(page).getByRole("status")).toHaveText("Thanks — you're subscribed.");
    execFileSync("npm", ["run", "--silent", "newsletter:unsubscribe", "--", addr], {
      stdio: "pipe",
    });
    expect((await rowsFor(addr))[0]?.status).toBe("unsubscribed");
    // Feature 002: category pages use the site-wide footer signup (#subscribe).
    await page.goto("/category/business");
    const footer = page.locator("#subscribe");
    await footer.getByRole("textbox", { name: "Email address" }).fill(addr);
    await footer.getByRole("button", { name: "Subscribe" }).click();
    await expect(footer.getByRole("status")).toHaveText("Thanks — you're subscribed.");
    expect(await rowsFor(addr)).toEqual([
      { email: addr, status: "active", source: "/category/business" },
    ]);
  });

  test("an invalid email shows an error next to the field", async ({ page }) => {
    await page.goto("/");
    const field = box(page).getByRole("textbox", { name: "Email address" });
    await field.fill("not-an-email");
    await box(page).getByRole("button", { name: "Subscribe" }).click();
    await expect(field).toHaveAccessibleDescription("Enter a valid email address.");
    await expect(field).toHaveAttribute("aria-invalid", "true");
  });

  test("the sixth attempt in an hour is rate-limited", async ({ page }) => {
    await page.goto("/");
    for (let i = 1; i <= 6; i++) {
      await box(page)
        .getByRole("textbox", { name: "Email address" })
        .fill(email(`rate${i}`));
      await box(page).getByRole("button", { name: "Subscribe" }).click();
      await expect(box(page).getByRole("status")).toHaveText(
        i < 6 ? "Thanks — you're subscribed." : "Please try again shortly.",
      );
    }
  });
});

test.describe("US7 — newsletter without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("submits and shows the confirmation", async ({ page }) => {
    const addr = email("nojs");
    await page.goto("/");
    await box(page).getByRole("textbox", { name: "Email address" }).fill(addr);
    await box(page).getByRole("button", { name: "Subscribe" }).click();
    await expect(page).toHaveURL(/\?newsletter=subscribed#newsletter$/);
    await expect(box(page).getByRole("status")).toHaveText("Thanks — you're subscribed.");
    expect((await rowsFor(addr))[0]?.status).toBe("active");
  });
});
