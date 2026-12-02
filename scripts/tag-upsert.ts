/** tag:upsert --name <n> — create or rename a tag. */
import { upsertTag } from "../src/server/queries/editorial";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE = "npm run tag:upsert -- --name <n>";
run(async () => {
  const { values } = parseCli({ name: { type: "string" } }, USAGE);
  const name = values.name?.trim();
  if (!name || name.length > 60) fail(`--name is required (1–60 characters).\n\nUsage: ${USAGE}`);
  const row = await upsertTag(name);
  summary("Tag upserted", [["slug", row?.slug]]);
  await revalidateTags(["tags", "posts"]);
});
