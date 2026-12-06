/** tips:delete <id…> — permanently deletes tips (e.g. on a deletion request). */
import { z } from "zod";
import { deleteTips } from "../src/server/queries/tips";
import { fail, parseCli, run, summary } from "./lib/cli";

const USAGE = "npm run tips:delete -- <id> [id…]";

run(async () => {
  const { positionals } = parseCli({}, USAGE);
  const ids = z.array(z.uuid()).min(1).safeParse(positionals);
  if (!ids.success) fail(`Give one or more tip ids (UUIDs).\n\nUsage: ${USAGE}`);
  summary("Tips deleted", [["tips", await deleteTips(ids.data)]]);
});
