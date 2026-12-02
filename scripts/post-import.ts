/**
 * post:import <file.md> [--publish | --at <ISO>] [--rename-slug <old-slug>]
 * Imports a Markdown file with YAML front-matter (contracts/operator-cli.md). Uploads local
 * images to Cloudinary, rejects body images without alt text, then creates/updates the post.
 * Nothing is written if validation fails.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { findImagesWithoutAlt } from "../src/server/integrations/markdown";
import { uploadImage } from "../src/server/integrations/cloudinary";
import { importPost, publishPost } from "../src/server/services/publishing";
import { formatZodIssues, postFrontMatter } from "../src/server/services/publishing-schemas";
import { fail, parseCli, parseWhen, requirePositional, run } from "./lib/cli";
import { report } from "./lib/outcome";

const USAGE =
  "npm run post:import -- <file.md> [--publish | --at <ISO>] [--rename-slug <old-slug>]";

const isLocalImage = (ref: string, baseDir: string) =>
  !/^(cloudinary:|https?:)/.test(ref) && existsSync(path.resolve(baseDir, ref));

async function uploadBodyImages(
  body: string,
  baseDir: string,
): Promise<{ body: string; uploaded: number }> {
  let uploaded = 0;
  const refs = [...body.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?/g)].map((m) => m[1] ?? "");
  let out = body;
  for (const ref of new Set(refs)) {
    if (!isLocalImage(ref, baseDir)) continue;
    const id = await uploadImage(path.resolve(baseDir, ref));
    out = out.split(`(${ref}`).join(`(cloudinary:${id}`);
    uploaded += 1;
  }
  return { body: out, uploaded };
}

run(async () => {
  const { values, positionals } = parseCli(
    { publish: { type: "boolean" }, at: { type: "string" }, "rename-slug": { type: "string" } },
    USAGE,
  );
  const file = path.resolve(requirePositional(positionals, "file.md", USAGE));
  if (!existsSync(file)) fail(`File not found: ${file}`);
  if (values.publish && values.at) fail("Use either --publish or --at, not both.");
  const at = parseWhen(values.at);
  const wantsPublish = Boolean(values.publish || at);

  const parsed = matter(readFileSync(file, "utf8"));
  const fm = postFrontMatter.safeParse(parsed.data);
  if (!fm.success)
    fail(
      `Invalid front-matter in ${path.basename(file)}:\n  - ${formatZodIssues(fm.error).join("\n  - ")}`,
    );

  // Validate everything before any upload or write (constitution §7.1, §7.3).
  const noAlt = findImagesWithoutAlt(parsed.content);
  if (noAlt.length) fail(`Body images need alt text: ${noAlt.join(", ")}`);
  if (wantsPublish) {
    const missing = [
      !fm.data.featured_image && "featured_image",
      !fm.data.featured_image_alt && "featured_image_alt",
      fm.data.tags.length === 0 && "tags",
    ].filter(Boolean);
    if (missing.length) fail(`Cannot publish: missing ${missing.join(", ")}.`);
  }

  const baseDir = path.dirname(file);
  let featuredId = fm.data.featured_image;
  if (featuredId && isLocalImage(featuredId, baseDir)) {
    featuredId = await uploadImage(path.resolve(baseDir, featuredId));
  }
  const { body, uploaded } = await uploadBodyImages(parsed.content.trim(), baseDir);

  const imported = await importPost({
    frontMatter: fm.data,
    body,
    featuredImagePublicId: featuredId,
    renameFrom: values["rename-slug"],
  });
  const outcomes = [imported];
  if (uploaded) imported.summary.push(`uploaded ${uploaded} body image(s)`);
  if (wantsPublish) outcomes.push(await publishPost(imported.post.slug, at));
  await report("Imported", outcomes);
});
