/** author:upsert --name <n> [--bio <b>] [--avatar <file-or-public_id>] [--role <r>] [--joined <year>] */
import { existsSync } from "node:fs";
import { uploadImage } from "../src/server/integrations/cloudinary";
import { upsertAuthor } from "../src/server/queries/editorial";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE =
  "npm run author:upsert -- --name <n> [--bio <b>] [--avatar <file-or-public_id>] [--role <r>] [--joined <year>]";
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
  const name = values.name?.trim();
  if (!name || name.length > 80) fail(`--name is required (1–80 characters).\n\nUsage: ${USAGE}`);
  if (values.bio && values.bio.length > 500) fail("--bio must be at most 500 characters.");
  // Feature 002 (data-model.md § authors): role ≤ 60 characters, joined year 1900–2100.
  const role = values.role?.trim();
  if (role !== undefined && (role.length < 1 || role.length > 60))
    fail("--role must be 1–60 characters.");
  let joinedYear: number | undefined;
  if (values.joined !== undefined) {
    joinedYear = Number(values.joined);
    if (!/^\d{4}$/.test(values.joined) || joinedYear < 1900 || joinedYear > 2100)
      fail("--joined must be a year between 1900 and 2100.");
  }
  const avatar =
    values.avatar && existsSync(values.avatar) ? await uploadImage(values.avatar) : values.avatar;
  const row = await upsertAuthor({
    name,
    bio: values.bio,
    avatarPublicId: avatar,
    role,
    joinedYear,
  });
  if (!row) fail("Author upsert failed.");
  summary("Author upserted", [["slug", row.slug]]);
  await revalidateTags(["posts", "authors", `author:${row.id}`]);
});
