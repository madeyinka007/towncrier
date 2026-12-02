/** newsletter:export [--status active|unsubscribed] — CSV to stdout for handover to an email provider. */
import { listSubscribers } from "../src/server/queries/newsletter";
import { fail, parseCli, run } from "./lib/cli";

const USAGE =
  "npm run --silent newsletter:export -- [--status active|unsubscribed] > subscribers.csv";
const csv = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

run(async () => {
  const { values } = parseCli({ status: { type: "string" } }, USAGE);
  const status = values.status ?? "active";
  if (status !== "active" && status !== "unsubscribed")
    fail(`Unknown status "${status}".\n\nUsage: ${USAGE}`);
  const rows = await listSubscribers(status);
  process.stdout.write("email,status,consent_at,source\n");
  for (const r of rows)
    process.stdout.write(
      [r.email, r.status, r.consentAt.toISOString(), r.source].map(csv).join(",") + "\n",
    );
  console.error(`${rows.length} subscriber(s) exported.`);
});
