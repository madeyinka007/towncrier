/** tips:list [--status new|read|spam] [--author <slug>] [--limit 50] [--full <id>] */
import { z } from "zod";
import { findTip, listTips } from "../src/server/queries/tips";
import { fail, parseCli, run, summary } from "./lib/cli";

const USAGE =
  "npm run tips:list -- [--status new|read|spam] [--author <slug>] [--limit 50] [--full <id>]";

run(async () => {
  const { values } = parseCli(
    {
      status: { type: "string" },
      author: { type: "string" },
      limit: { type: "string" },
      full: { type: "string" },
    },
    USAGE,
  );
  if (values.full) {
    const id = z.uuid().safeParse(values.full);
    if (!id.success) fail(`--full needs a tip id (UUID).\n\nUsage: ${USAGE}`);
    const tip = await findTip(id.data);
    if (!tip) fail(`No tip with id ${id.data}.`);
    summary("Tip", [
      ["id", tip.id],
      ["received", tip.createdAt.toISOString()],
      ["status", tip.status],
      ["author", tip.authorSlug ?? "—"],
      ["source", tip.source],
      ["name", tip.name ?? "—"],
      ["contact email", tip.contactEmail ?? "—"],
    ]);
    console.log(`\n${tip.message}\n`);
    return;
  }
  const status = z.enum(["new", "read", "spam"]).optional().safeParse(values.status);
  if (!status.success) fail(`Unknown status "${values.status}".\n\nUsage: ${USAGE}`);
  const limit = z.coerce.number().int().min(1).max(500).default(50).safeParse(values.limit);
  if (!limit.success) fail(`--limit must be 1–500.\n\nUsage: ${USAGE}`);
  const rows = await listTips({
    status: status.data,
    authorSlug: values.author,
    limit: limit.data,
  });
  console.table(
    rows.map((r) => ({
      id: r.id,
      received: r.createdAt.toISOString().slice(0, 16).replace("T", " "),
      status: r.status,
      author: r.authorSlug ?? "",
      source: r.source,
      name: r.name ?? "",
      email: r.contactEmail ?? "",
      message: r.message.replace(/\s+/g, " ").slice(0, 120),
    })),
  );
  console.log(`${rows.length} tip(s) (${status.data ?? "all"})`);
});
