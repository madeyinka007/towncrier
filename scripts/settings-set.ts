/**
 * settings:set [--community-category <slug|none>] [--picture-news-category <slug|none>]
 * Editor settings: the homepage Community block (feature 002 FR-007) and Picture News block
 * (feature 003 FR-026). `none` hides the block.
 */
import { findCategoryIdBySlug } from "../src/server/queries/editorial";
import { setCommunityCategory, setPictureNewsCategory } from "../src/server/queries/settings";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run settings:set -- [--community-category <category-slug|none>] [--picture-news-category <category-slug|none>]";

async function categoryIdFor(slug: string): Promise<string | null> {
  if (slug === "none") return null;
  const id = (await findCategoryIdBySlug(slug)) ?? null;
  if (!id) fail(`Unknown category "${slug}".`);
  return id;
}

run(async () => {
  const { values } = parseCli(
    {
      "community-category": { type: "string" },
      "picture-news-category": { type: "string" },
    },
    USAGE,
  );
  const community = values["community-category"]?.trim();
  const pictureNews = values["picture-news-category"]?.trim();
  if (!community && !pictureNews) fail(`Nothing to set.\n\nUsage: ${USAGE}`);
  const lines: Array<[string, unknown]> = [];
  if (community) {
    await setCommunityCategory(await categoryIdFor(community));
    lines.push(["community block", community === "none" ? "hidden" : community]);
  }
  if (pictureNews) {
    await setPictureNewsCategory(await categoryIdFor(pictureNews));
    lines.push(["picture news block", pictureNews === "none" ? "hidden" : pictureNews]);
  }
  summary("Settings updated", lines);
  await revalidateTags(["settings"]);
});
