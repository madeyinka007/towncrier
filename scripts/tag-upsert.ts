/** tag:upsert --name <n> — create or rename a tag. */
import { SCRIPT_CONTEXT } from "../src/server/services/changes";
import { saveTag } from "../src/server/services/taxonomy";
import { tagInput } from "../src/server/services/taxonomy-schemas";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE = "npm run tag:upsert -- --name <n>";

/** Shares its schema and service with the /manage route (feature 003 research.md R-06). */
run(async () => {
  const { values } = parseCli({ name: { type: "string" } }, USAGE);
  const parsed = tagInput.safeParse({ name: values.name ?? "" });
  if (!parsed.success) fail(`--name is required (1–60 characters).\n\nUsage: ${USAGE}`);
  const outcome = await saveTag(parsed.data, { upsertBySlug: true }, SCRIPT_CONTEXT);
  summary("Tag upserted", [["slug", outcome.slug]]);
  await revalidateTags(outcome.tags);
});
