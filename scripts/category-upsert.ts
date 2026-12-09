/** category:upsert --name <n> [--slug] [--description] [--order <n>] [--nav|--no-nav] [--seo-title] [--seo-description] [--og-image] */
import { slugify } from "../src/lib/slug";
import { SCRIPT_CONTEXT } from "../src/server/services/changes";
import { saveCategory } from "../src/server/services/taxonomy";
import { categoryInput } from "../src/server/services/taxonomy-schemas";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run category:upsert -- --name <n> [--slug <s>] [--description <d>] [--order <n>] [--nav | --no-nav] [--seo-title <t>] [--seo-description <d>] [--og-image <public_id>]";

/** Shares its schema and service with the /manage route (feature 003 research.md R-06). */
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
  const parsed = categoryInput.safeParse({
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
  const outcome = await saveCategory(parsed.data, { upsertBySlug: true }, SCRIPT_CONTEXT);
  summary("Category upserted", [
    ["slug", outcome.slug],
    ["id", outcome.id],
  ]);
  await revalidateTags(outcome.tags);
});
