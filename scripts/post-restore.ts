/** post:restore <slug> — Move an archived post back to draft (contracts/operator-cli.md). */
import { restorePost } from "../src/server/services/publishing";
import { parseCli, requirePositional, run } from "./lib/cli";
import { report } from "./lib/outcome";

const USAGE = "npm run post:restore -- <slug>";
run(async () => {
  const { positionals } = parseCli({}, USAGE);
  await report("Done", await restorePost(requirePositional(positionals, "slug", USAGE)));
});
