/** post:list [--status <s>] [--category <slug>] — table of posts for operators. */
import { z } from "zod";
import { listPostsForOperator } from "../src/server/queries/editorial";
import { fail, parseCli, run } from "./lib/cli";

const USAGE = "npm run post:list -- [--status draft|published|archived] [--category <slug>]";
const status = z.enum(["draft", "scheduled", "published", "archived"]).optional();

run(async () => {
  const { values } = parseCli({ status: { type: "string" }, category: { type: "string" } }, USAGE);
  const parsedStatus = status.safeParse(values.status);
  if (!parsedStatus.success) fail(`Unknown status "${values.status}".\n\nUsage: ${USAGE}`);
  const rows = await listPostsForOperator({
    status: parsedStatus.data,
    categorySlug: values.category,
  });
  const now = Date.now();
  console.table(
    rows.map((r) => ({
      slug: r.slug,
      status:
        r.status === "published" && r.publishedAt && r.publishedAt.getTime() > now
          ? "scheduled"
          : r.status,
      published: r.publishedAt?.toISOString().slice(0, 16).replace("T", " ") ?? "—",
      category: r.category,
      featured: r.isFeatured ? "yes" : "",
    })),
  );
  console.log(`${rows.length} post(s)`);
});
