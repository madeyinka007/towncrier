import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "./fixtures";
import { e2eDb } from "./db";

/** US9 — editors publish through operator scripts only (constitution §7.1). */
const dir = mkdtempSync(path.join(tmpdir(), "towncrier-e2e-"));
const stamp = Date.now().toString(36);

function script(baseURL: string, name: string, args: string[]): { code: number; output: string } {
  try {
    const output = execFileSync("npm", ["run", "--silent", name, "--", ...args], {
      env: { ...process.env, NEXT_PUBLIC_SITE_URL: baseURL },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, output };
  } catch (error) {
    const e = error as { status?: number; stdout?: string; stderr?: string };
    return { code: e.status ?? 1, output: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

function markdown(
  file: string,
  front: Record<string, unknown>,
  body = "A short story body for testing.",
) {
  const yaml = Object.entries(front)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  const full = path.join(dir, file);
  writeFileSync(full, `---\n${yaml}\n---\n${body}\n`);
  return full;
}

const base = (title: string) => ({
  title,
  excerpt: "Written by the end-to-end test.",
  category: "policies",
  author: "amara-okafor",
  featured_image: "samples/landscapes/beach-boat",
  featured_image_alt: "Boat on a beach",
  tags: ["Transport"],
});

async function countPosts(slugLike: string): Promise<number> {
  const db = e2eDb();
  try {
    const { rows } = await db.query("select count(*)::int as n from posts where slug like $1", [
      slugLike,
    ]);
    return rows[0].n as number;
  } finally {
    await db.end();
  }
}

test.describe("US9 — editorial publishing without a web admin", () => {
  test.describe.configure({ mode: "serial" });

  test.afterAll(async () => {
    const db = e2eDb();
    try {
      await db.query("delete from posts where slug like $1", [`e2e-%-${stamp}`]);
    } finally {
      await db.end();
    }
  });

  test("an import missing alt text is rejected and writes nothing", async ({ baseURL }) => {
    const title = `E2E Missing Alt ${stamp}`;
    const file = markdown("noalt.md", { ...base(title), featured_image_alt: undefined });
    const res = script(baseURL as string, "post:import", [file, "--publish"]);
    expect(res.code).not.toBe(0);
    expect(res.output).toContain("featured_image_alt");
    expect(await countPosts(`e2e-missing-alt-${stamp}%`)).toBe(0);
  });

  test("a published import appears on the homepage, its category, search and the sitemap", async ({
    page,
    request,
    baseURL,
  }) => {
    const title = `E2E Ferry Fares Published ${stamp}`;
    const slug = `e2e-ferry-fares-published-${stamp}`;
    const res = script(baseURL as string, "post:import", [
      markdown("pub.md", base(title)),
      "--publish",
    ]);
    expect(res.code, res.output).toBe(0);
    await expect
      .poll(async () => (await request.get(`/article/${slug}`)).status(), { timeout: 45_000 })
      .toBe(200);
    await expect(async () => {
      await page.goto("/");
      await expect(page.locator(`a[href="/article/${slug}"]`).first()).toBeAttached();
    }).toPass({ timeout: 20_000 });
    await expect(async () => {
      await page.goto("/category/policies");
      await expect(page.locator(`a[href="/article/${slug}"]`).first()).toBeAttached();
    }).toPass({ timeout: 20_000 });
    await page.goto(`/search?q=${encodeURIComponent(`ferry fares published ${stamp}`)}`);
    await expect(page.locator(`a[href="/article/${slug}"]`).first()).toBeAttached();
    await expect
      .poll(async () => (await request.get("/sitemap.xml")).text(), { timeout: 20_000 })
      .toContain(`/article/${slug}`);
  });

  test("a scheduled post is hidden until its time, then public", async ({ request, baseURL }) => {
    test.setTimeout(120_000); // waits 20 s for the scheduled time, then polls up to 90 s
    const slug = `e2e-scheduled-ferry-${stamp}`;
    const at = new Date(Date.now() + 20_000).toISOString();
    const res = script(baseURL as string, "post:import", [
      markdown("sched.md", base(`E2E Scheduled Ferry ${stamp}`)),
      "--at",
      at,
    ]);
    expect(res.code, res.output).toBe(0);
    expect(res.output).toContain("scheduled for");
    expect((await request.get(`/article/${slug}`)).status()).toBe(404);
    await expect
      .poll(async () => (await request.get(`/article/${slug}`)).status(), {
        timeout: 90_000,
        intervals: [3_000],
      })
      .toBe(200);
    const html = await (await request.get(`/article/${slug}`)).text();
    expect(html).toContain(`E2E Scheduled Ferry ${stamp}`);
  });

  test("the public site exposes no content-editing endpoint", async ({ request }) => {
    for (const p of ["/api/posts", "/api/admin", "/api/articles"]) {
      expect((await request.post(p, { data: {} })).status(), p).toBe(404);
    }
    expect((await request.post("/api/revalidate", { data: { tags: ["posts"] } })).status()).toBe(
      401,
    );
  });
});
