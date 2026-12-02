/** comments:moderate <id…> --approve | --reject | --spam */
import { z } from "zod";
import { moderate } from "../src/server/services/comments";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE = "npm run comments:moderate -- <id> [id…] --approve | --reject | --spam";

run(async () => {
  const { values, positionals } = parseCli(
    { approve: { type: "boolean" }, reject: { type: "boolean" }, spam: { type: "boolean" } },
    USAGE,
  );
  const chosen = (["approve", "reject", "spam"] as const).filter((k) => values[k]);
  if (chosen.length !== 1)
    fail(`Choose exactly one of --approve, --reject, --spam.\n\nUsage: ${USAGE}`);
  const ids = z.array(z.uuid()).min(1).safeParse(positionals);
  if (!ids.success) fail(`Give one or more comment ids (UUIDs).\n\nUsage: ${USAGE}`);
  const status = ({ approve: "approved", reject: "rejected", spam: "spam" } as const)[chosen[0]!];
  const postIds = await moderate(ids.data, status);
  summary("Moderated", [
    ["comments", ids.data.length],
    ["status", status],
    ["posts affected", postIds.length],
  ]);
  await revalidateTags(postIds.map((id) => `post:${id}`));
});
