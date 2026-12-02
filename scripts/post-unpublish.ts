/** post:unpublish <slug> — Return the post to draft (page then 404s) (contracts/operator-cli.md). */
import { unpublishPost } from "../src/server/services/publishing";
import { parseCli, requirePositional, run } from "./lib/cli";
import { report } from "./lib/outcome";

const USAGE = "npm run post:unpublish -- <slug>";
run(async () => {
  const { positionals } = parseCli({}, USAGE);
  await report("Done", await unpublishPost(requirePositional(positionals, "slug", USAGE)));
});
