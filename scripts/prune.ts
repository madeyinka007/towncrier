/**
 * prune — daily: delete expired rate-limit windows, view events older than 90 days and tips older
 * than TIP_RETENTION_DAYS (default 365, constitution §8.9), and editorial change-log rows older
 * than 180 days (feature 003).
 */
import { env } from "../src/config/env";
import { prune } from "../src/server/queries/maintenance";
import { parseCli, run, summary } from "./lib/cli";

run(async () => {
  parseCli({}, "npm run prune");
  const result = await prune(new Date(), env.TIP_RETENTION_DAYS);
  summary("Pruned", [
    ["rate-limit windows", result.rateLimits],
    ["view events", result.viewEvents],
    ["tips", result.tips],
    ["sign-in links", result.signInTokens],
    ["sessions", result.sessions],
    ["change-log rows", result.changes],
  ]);
});
