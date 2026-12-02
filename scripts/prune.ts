/** prune — daily: delete expired rate-limit windows and view events older than 90 days. */
import { prune } from "../src/server/queries/maintenance";
import { parseCli, run, summary } from "./lib/cli";

run(async () => {
  parseCli({}, "npm run prune");
  const result = await prune();
  summary("Pruned", [
    ["rate-limit windows", result.rateLimits],
    ["view events", result.viewEvents],
  ]);
});
