/** newsletter:unsubscribe <email> — for unsubscribe and deletion requests (privacy policy). */
import { setSubscriberStatus } from "../src/server/queries/newsletter";
import { parseCli, requirePositional, run, summary } from "./lib/cli";

const USAGE = "npm run newsletter:unsubscribe -- <email>";
run(async () => {
  const { positionals } = parseCli({}, USAGE);
  const email = requirePositional(positionals, "email", USAGE);
  const changed = await setSubscriberStatus(email, "unsubscribed");
  summary("Newsletter", [
    [changed ? "unsubscribed" : "not found", email.replace(/^(.).*@/, "$1***@")],
  ]);
});
