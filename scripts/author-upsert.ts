/** author:upsert --name <n> [--bio <b>] [--avatar <file-or-public_id>] [--role <r>] [--joined <year>] */
import { existsSync } from "node:fs";
import { uploadImage } from "../src/server/integrations/cloudinary";
import { SCRIPT_CONTEXT } from "../src/server/services/changes";
import { saveAuthor } from "../src/server/services/taxonomy";
import { authorInput } from "../src/server/services/taxonomy-schemas";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run author:upsert -- --name <n> [--bio <b>] [--avatar <file-or-public_id>] [--role <r>] [--joined <year>]";

/** Shares its schema and service with the /manage route (feature 003 research.md R-06). */
run(async () => {
  const { values } = parseCli(
    {
      name: { type: "string" },
      bio: { type: "string" },
      avatar: { type: "string" },
      role: { type: "string" },
      joined: { type: "string" },
    },
    USAGE,
  );
  if (values.joined !== undefined && !/^\d{4}$/.test(values.joined))
    fail("--joined must be a year between 1900 and 2100.");
  const parsed = authorInput.safeParse({
    name: values.name ?? "",
    bio: values.bio,
    role: values.role,
    joinedYear: values.joined,
  });
  if (!parsed.success)
    fail(
      `${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n")}\n\nUsage: ${USAGE}`,
    );
  const avatar =
    values.avatar && existsSync(values.avatar) ? await uploadImage(values.avatar) : values.avatar;
  const outcome = await saveAuthor(
    { ...parsed.data, avatarPublicId: avatar },
    { upsertBySlug: true },
    SCRIPT_CONTEXT,
  );
  summary("Author upserted", [["slug", outcome.slug]]);
  await revalidateTags(outcome.tags);
});
