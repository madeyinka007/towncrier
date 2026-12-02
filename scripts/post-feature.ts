/** post:feature <slug> [--off] — turn the homepage featured flag on or off. */
import { setFeatured } from "../src/server/services/publishing";
import { parseCli, requirePositional, run } from "./lib/cli";
import { report } from "./lib/outcome";

const USAGE = "npm run post:feature -- <slug> [--off]";
run(async () => {
  const { values, positionals } = parseCli({ off: { type: "boolean" } }, USAGE);
  await report(
    "Featured",
    await setFeatured(requirePositional(positionals, "slug", USAGE), !values.off),
  );
});
