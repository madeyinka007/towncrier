/** post:archive <slug> — Archive the post (page then returns 410) (contracts/operator-cli.md). */
import { archivePost } from "../src/server/services/publishing";
import { parseCli, requirePositional, run } from "./lib/cli";
import { report } from "./lib/outcome";

const USAGE = "npm run post:archive -- <slug>";
run(async () => {
  const { positionals } = parseCli({}, USAGE);
  await report("Done", await archivePost(requirePositional(positionals, "slug", USAGE)));
});
