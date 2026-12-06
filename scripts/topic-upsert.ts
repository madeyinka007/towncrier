/** topic:upsert --name <n> [--description <d>] [--featured | --not-featured] [--key-story <slug|none>] */
import {
  findKeyStoryCandidate,
  setTopicKeyPost,
  upsertTopic,
} from "../src/server/queries/editorial";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run topic:upsert -- --name <n> [--description <d>] [--featured | --not-featured] [--key-story <post-slug|none>]";
run(async () => {
  const { values } = parseCli(
    {
      name: { type: "string" },
      description: { type: "string" },
      featured: { type: "boolean" },
      "not-featured": { type: "boolean" },
      "key-story": { type: "string" },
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
  if (!row) fail("Topic upsert failed.");
  const lines: Array<[string, unknown]> = [["slug", row.slug]];
  const keyStory = values["key-story"]?.trim();
  if (keyStory) {
    // feature 002: the key story must be a published post in this topic (data-model.md).
    if (keyStory === "none") {
      await setTopicKeyPost(row.id, null);
      lines.push(["key story", "none (newest story is shown)"]);
    } else {
      const post = await findKeyStoryCandidate(keyStory, row.id);
      if (!post) fail(`"${keyStory}" is not a published post in topic "${name}".`);
      await setTopicKeyPost(row.id, post.id);
      lines.push(["key story", keyStory]);
    }
  }
  summary("Topic upserted", lines);
  await revalidateTags(["topics", `topic:${row.id}`]);
});
