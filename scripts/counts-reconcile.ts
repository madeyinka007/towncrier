/** counts:reconcile [--dry-run] — recompute like/comment counters and raise view counters from source tables. */
import { findCounterDrift, reconcileCounters } from "../src/server/queries/maintenance";
import { parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

run(async () => {
  const { values } = parseCli(
    { "dry-run": { type: "boolean" } },
    "npm run counts:reconcile -- [--dry-run]",
  );
  const drift = await findCounterDrift();
  if (drift.length) console.table(drift);
  if (values["dry-run"] || drift.length === 0) {
    summary("Counter reconciliation", [
      ["drift found", drift.length],
      ["changed", 0],
    ]);
    return;
  }
  const updated = await reconcileCounters();
  summary("Counter reconciliation", [
    ["drift found", drift.length],
    ["posts updated", updated],
  ]);
  await revalidateTags(["posts", "trending"]);
});
