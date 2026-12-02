/** cache:revalidate <tag…> — ask the running site to drop cached data for these tags. */
import { CACHE_TAG_PATTERN } from "../src/server/services/revalidation";
import { fail, parseCli, run } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run cache:revalidate -- <tag> [tag…]   (posts, nav, tags, topics, trending, post:<id>, category:<id>)";
run(async () => {
  const { positionals } = parseCli({}, USAGE);
  if (positionals.length === 0) fail(`Give at least one tag.\n\nUsage: ${USAGE}`);
  const bad = positionals.filter((t) => !CACHE_TAG_PATTERN.test(t));
  if (bad.length) fail(`Unknown cache tag(s): ${bad.join(", ")}\n\nUsage: ${USAGE}`);
  await revalidateTags(positionals);
});
