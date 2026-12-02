/** comments:list [--status pending|approved|rejected|spam] [--post <slug>] [--show-email] */
import { z } from "zod";
import { listCommentsForModeration } from "../src/server/queries/comments";
import { fail, parseCli, run } from "./lib/cli";

const USAGE =
  "npm run comments:list -- [--status pending|approved|rejected|spam] [--post <slug>] [--show-email]";
const status = z.enum(["pending", "approved", "rejected", "spam"]).optional();

run(async () => {
  const { values } = parseCli(
    { status: { type: "string" }, post: { type: "string" }, "show-email": { type: "boolean" } },
    USAGE,
  );
  const parsed = status.safeParse(values.status ?? "pending");
  if (!parsed.success) fail(`Unknown status "${values.status}".\n\nUsage: ${USAGE}`);
  const rows = await listCommentsForModeration({ status: parsed.data, postSlug: values.post });
  console.table(
    rows.map((r) => ({
      id: r.id,
      post: r.postSlug,
      name: r.authorName,
      ...(values["show-email"] ? { email: r.authorEmail ?? "" } : {}),
      created: r.createdAt.toISOString().slice(0, 16).replace("T", " "),
      body: r.body.replace(/\s+/g, " ").slice(0, 80),
    })),
  );
  console.log(`${rows.length} comment(s) (${parsed.data ?? "all"})`);
});
