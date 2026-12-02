/** category:upsert --name <n> [--slug] [--description] [--order <n>] [--nav|--no-nav] [--seo-title] [--seo-description] [--og-image] */
import { z } from "zod";
import { slugify } from "../src/lib/slug";
import { slugParam } from "../src/lib/params";
import { upsertCategory } from "../src/server/queries/editorial";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run category:upsert -- --name <n> [--slug <s>] [--description <d>] [--order <n>] [--nav | --no-nav] [--seo-title <t>] [--seo-description <d>] [--og-image <public_id>]";
const schema = z.object({
  name: z.string().trim().min(1).max(60),
  slug: slugParam,
  description: z.string().trim().max(300).optional(),
  navOrder: z.coerce.number().int().min(0).max(1000).optional(),
  inNav: z.boolean().optional(),
  seoTitle: z.string().trim().max(60).optional(),
  seoDescription: z.string().trim().max(160).optional(),
  ogImagePublicId: z.string().trim().max(255).optional(),
});

run(async () => {
  const { values } = parseCli(
    {
      name: { type: "string" },
      slug: { type: "string" },
      description: { type: "string" },
      order: { type: "string" },
      nav: { type: "boolean" },
      "no-nav": { type: "boolean" },
      "seo-title": { type: "string" },
      "seo-description": { type: "string" },
      "og-image": { type: "string" },
    },
    USAGE,
  );
  if (!values.name) fail(`--name is required.\n\nUsage: ${USAGE}`);
  const parsed = schema.safeParse({
    name: values.name,
    slug: values.slug ?? slugify(values.name),
    description: values.description,
    navOrder: values.order,
    inNav: values["no-nav"] ? false : values.nav ? true : undefined,
    seoTitle: values["seo-title"],
    seoDescription: values["seo-description"],
    ogImagePublicId: values["og-image"],
  });
  if (!parsed.success)
    fail(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n"));
  const row = await upsertCategory(parsed.data);
  summary("Category upserted", [
    ["slug", row.slug],
    ["id", row.id],
  ]);
  await revalidateTags(["nav", `category:${row.id}`, "posts"]);
});
