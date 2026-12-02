/** post:publish <slug> [--at <ISO>] — publish now, or schedule (contracts/operator-cli.md). */
import { publishPost } from "../src/server/services/publishing";
import { parseCli, parseWhen, requirePositional, run } from "./lib/cli";
import { report } from "./lib/outcome";

const USAGE = "npm run post:publish -- <slug> [--at <ISO>]";
run(async () => {
  const { values, positionals } = parseCli({ at: { type: "string" } }, USAGE);
  await report(
    "Published",
    await publishPost(requirePositional(positionals, "slug", USAGE), parseWhen(values.at)),
  );
});
