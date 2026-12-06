/** readers:stats — counts only, no personal data (contracts/operator-cli.md). */
import { readerCounts } from "../src/server/queries/readers";
import { parseCli, run, summary } from "./lib/cli";

run(async () => {
  parseCli({}, "npm run readers:stats");
  const c = await readerCounts();
  summary("Reader accounts", [
    ["accounts", c?.accounts ?? 0],
    ["new in 7 days", c?.recent ?? 0],
    ["saved articles", c?.saved ?? 0],
    ["follows", c?.follows ?? 0],
  ]);
});
