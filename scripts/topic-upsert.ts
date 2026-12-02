/** topic:upsert --name <n> [--description <d>] [--featured | --not-featured] */
import { upsertTopic } from "../src/server/queries/editorial";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run topic:upsert -- --name <n> [--description <d>] [--featured | --not-featured]";
run(async () => {
  const { values } = parseCli(
    {
      name: { type: "string" },
      description: { type: "string" },
      featured: { type: "boolean" },
      "not-featured": { type: "boolean" },
    },
    USAGE,
  );
  const name = values.name?.trim();
  if (!name || name.length > 60) fail(`--name is required (1–60 characters).\n\nUsage: ${USAGE}`);
  if (values.description && values.description.length > 300)
    fail("--description must be at most 300 characters.");
  const row = await upsertTopic({
    name,
    description: values.description,
    isFeatured: values["not-featured"] ? false : values.featured ? true : undefined,
  });
  summary("Topic upserted", [["slug", row?.slug]]);
  await revalidateTags(["topics"]);
});
