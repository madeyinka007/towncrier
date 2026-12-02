import { execFileSync } from "node:child_process";
import { expect, test } from "./fixtures";
import { e2eDb } from "./db";
import { SEED } from "./seed-data";

const article = `/article/${SEED.published}`;
const stamp = Date.now().toString(36);

async function commentRows(bodyLike: string) {
  const db = e2eDb();
  try {
    const { rows } = await db.query(
      "select id, status, author_email from comments where body like $1 order by created_at",
      [bodyLike],
    );
    return rows as Array<{ id: string; status: string; author_email: string | null }>;
  } finally {
    await db.end();
  }
}

test.afterAll(async () => {
  const db = e2eDb();
  try {
    await db.query("delete from comments where body like $1", [`%${stamp}%`]);
    await db.query(
      "update posts p set comment_count = (select count(*) from comments c where c.post_id = p.id and c.status = 'approved') where slug = $1",
      [SEED.published],
    );
  } finally {
    await db.end();
  }
});

async function fillAndSubmit(
  page: import("@playwright/test").Page,
  body: string,
  name = "Ada Reader",
) {
  await page.getByRole("textbox", { name: "Comment", exact: true }).fill(body);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await page
    .getByRole("textbox", { name: "Email (optional, never shown)" })
    .fill("ada@example.org");
  await page.waitForTimeout(3_300); // the server requires ≥ 3 s between render and submit
  await page.getByRole("button", { name: "Post comment" }).click();
}

test.describe("US6 — comments", () => {
  test("submitting shows the moderation notice; it appears only after approval @smoke", async ({
    page,
    baseURL,
  }) => {
    const body = `Thoughtful comment ${stamp} one`;
    await page.goto(article);
    await fillAndSubmit(page, body);
    await expect(page.getByText("Your comment is awaiting moderation.")).toBeVisible();
    const [row] = await commentRows(`%${stamp} one%`);
    expect(row?.status).toBe("pending");
    await page.reload();
    await expect(page.getByText(body)).toHaveCount(0);

    execFileSync("npm", ["run", "--silent", "comments:moderate", "--", row!.id, "--approve"], {
      env: { ...process.env, NEXT_PUBLIC_SITE_URL: baseURL },
      stdio: "pipe",
    });
    await expect(async () => {
      await page.reload();
      await expect(page.getByText(body)).toBeVisible();
    }).toPass({ timeout: 15_000 });
    await expect(page.locator("main")).not.toContainText("ada@example.org");
  });

  test("hostile markup is shown as plain text and links are not clickable", async ({
    page,
    request,
    baseURL,
  }) => {
    const db = e2eDb();
    const body = `<script>alert('x${stamp}')</script> see https://example.org/${stamp}`;
    try {
      await db.query(
        `insert into comments (post_id, author_name, body, body_hash, status, ip_hash)
         select id, 'Mallory', $1::text, md5($1::text) || md5($1::text), 'approved', repeat('a', 64) from posts where slug = $2`,
        [body, SEED.published],
      );
      const { rows } = await db.query("select id from posts where slug = $1", [SEED.published]);
      await request.post(`${baseURL}/api/revalidate`, {
        headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` },
        data: { tags: [`post:${rows[0].id}`] },
      });
    } finally {
      await db.end();
    }
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    await expect(async () => {
      await page.goto(`${article}?comments=1`);
      await expect(
        page.getByText(`<script>alert('x${stamp}')</script>`, { exact: false }),
      ).toBeVisible();
    }).toPass({ timeout: 15_000 });
    expect(dialogs).toEqual([]);
    await expect(page.locator(`#comments-heading ~ ol a[href*="${stamp}"]`)).toHaveCount(0);
  });

  test("missing name and too-short comment are reported per field and the text is kept", async ({
    page,
  }) => {
    await page.goto(article);
    await page.getByRole("textbox", { name: "Comment", exact: true }).fill("x");
    await page.waitForTimeout(3_300);
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(
      page.getByRole("textbox", { name: "Comment", exact: true }),
    ).toHaveAccessibleDescription(/too short/);
    await expect(page.getByRole("textbox", { name: "Comment", exact: true })).toHaveValue("x");
  });

  test("automated-looking submissions are never published", async ({ page }) => {
    await page.goto(article);
    // Too fast: submitted immediately after load.
    await page.getByRole("textbox", { name: "Comment", exact: true }).fill(`Fast bot ${stamp}`);
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Bot");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByText("Please wait a moment and try again.")).toBeVisible();
    // Too many links.
    await page.reload();
    await fillAndSubmit(page, `Links ${stamp} https://a.test https://b.test https://c.test`);
    await expect(page.getByText("Your comment is awaiting moderation.")).toBeVisible();
    expect((await commentRows(`Fast bot ${stamp}%`)).length).toBe(0);
    expect((await commentRows(`Links ${stamp}%`)).map((r) => r.status)).toEqual(["spam"]);
  });

  test("the fourth comment in ten minutes from one visitor is rate-limited", async ({ page }) => {
    test.slow(); // four submissions, each waiting out the 3-second anti-bot timer
    for (let i = 1; i <= 4; i++) {
      await page.goto(article);
      await fillAndSubmit(page, `Rate test ${stamp} number ${i}`);
      if (i < 4) await expect(page.getByText("Your comment is awaiting moderation.")).toBeVisible();
    }
    await expect(page.getByText("Please try again shortly.")).toBeVisible();
  });
});

test.describe("US6 — comments without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the form still submits and shows the moderation notice", async ({ page }) => {
    await page.goto(article);
    await fillAndSubmit(page, `No JS comment ${stamp}`);
    await expect(page.getByText("Your comment is awaiting moderation.")).toBeVisible();
    expect((await commentRows(`No JS comment ${stamp}%`)).map((r) => r.status)).toEqual([
      "pending",
    ]);
  });
});
