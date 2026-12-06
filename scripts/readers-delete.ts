/** readers:delete --email <email> — deletes a reader account on request (privacy policy). */
import { z } from "zod";
import { deleteAccount, findAccountByEmail } from "../src/server/queries/readers";
import { fail, parseCli, run } from "./lib/cli";

const USAGE = "npm run readers:delete -- --email <email>";

run(async () => {
  const { values } = parseCli({ email: { type: "string" } }, USAGE);
  const email = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email())
    .safeParse(values.email ?? "");
  if (!email.success) fail(`Give the account's email address.\n\nUsage: ${USAGE}`);
  const account = await findAccountByEmail(email.data);
  // Prints only the outcome, never account details (Principle VI: minimal data).
  console.log(account && (await deleteAccount(account.id)) ? "deleted" : "not found");
});
