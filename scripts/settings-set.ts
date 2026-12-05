/** settings:set --community-category <slug|none> — editor settings (feature 002 FR-007). */
import { findCategoryIdBySlug } from "../src/server/queries/editorial";
import { setCommunityCategory } from "../src/server/queries/settings";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE = "npm run settings:set -- --community-category <category-slug|none>";

run(async () => {
  const { values } = parseCli({ "community-category": { type: "string" } }, USAGE);
  const slug = values["community-category"]?.trim();
  if (!slug) fail(`Nothing to set.\n\nUsage: ${USAGE}`);
  let categoryId: string | null = null;
  if (slug !== "none") {
    categoryId = (await findCategoryIdBySlug(slug)) ?? null;
    if (!categoryId) fail(`Unknown category "${slug}".`);
  }
  await setCommunityCategory(categoryId);
  summary("Settings updated", [["community block", slug === "none" ? "hidden" : slug]]);
  await revalidateTags(["settings"]);
});
