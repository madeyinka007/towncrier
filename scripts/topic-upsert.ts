/** topic:upsert --name <n> [--description <d>] [--featured | --not-featured] [--key-story <slug|none>] */
import { SCRIPT_CONTEXT } from "../src/server/services/changes";
import { saveTopic } from "../src/server/services/taxonomy";
import { topicInput } from "../src/server/services/taxonomy-schemas";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run topic:upsert -- --name <n> [--description <d>] [--featured | --not-featured] [--key-story <post-slug|none>]";

/** Shares its schema and service with the /manage route (feature 003 research.md R-06). */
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
  const parsed = topicInput.safeParse({
    name: values.name ?? "",
    description: values.description,
    isFeatured: values["not-featured"] ? false : values.featured ? true : undefined,
    keyPostSlug: values["key-story"]?.trim() || undefined,
  });
  if (!parsed.success)
    fail(
      `${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n")}\n\nUsage: ${USAGE}`,
    );
  const { keyPostSlug, ...rest } = parsed.data;
  // The key story must be a published post in this topic (feature 002 data-model.md).
  const outcome = await saveTopic(
    { ...rest, keyPostSlug: keyPostSlug === "none" ? null : keyPostSlug },
    { upsertBySlug: true },
    SCRIPT_CONTEXT,
  ).catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
  const lines: Array<[string, unknown]> = [["slug", outcome.slug]];
  if (keyPostSlug)
    lines.push([
      "key story",
      keyPostSlug === "none" ? "none (newest story is shown)" : keyPostSlug,
    ]);
  summary("Topic upserted", lines);
  await revalidateTags(outcome.tags);
});
