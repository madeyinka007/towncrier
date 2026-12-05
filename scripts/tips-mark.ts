/** tips:mark <id…> --status read|spam */
import { z } from "zod";
import { setTipStatus } from "../src/server/queries/tips";
import { fail, parseCli, run, summary } from "./lib/cli";

const USAGE = "npm run tips:mark -- <id> [id…] --status read|spam";

run(async () => {
  const { values, positionals } = parseCli({ status: { type: "string" } }, USAGE);
  const status = z.enum(["read", "spam"]).safeParse(values.status);
  if (!status.success) fail(`--status must be read or spam.\n\nUsage: ${USAGE}`);
  const ids = z.array(z.uuid()).min(1).safeParse(positionals);
  if (!ids.success) fail(`Give one or more tip ids (UUIDs).\n\nUsage: ${USAGE}`);
  const changed = await setTipStatus(ids.data, status.data);
  summary("Tips updated", [
    ["tips", changed],
    ["status", status.data],
  ]);
});
