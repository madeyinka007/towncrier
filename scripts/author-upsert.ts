/** author:upsert --name <n> [--bio <b>] [--avatar <file-or-public_id>] */
import { existsSync } from "node:fs";
import { uploadImage } from "../src/server/integrations/cloudinary";
import { upsertAuthor } from "../src/server/queries/editorial";
import { fail, parseCli, run, summary } from "./lib/cli";
import { revalidateTags } from "./lib/revalidate";

const USAGE = "npm run author:upsert -- --name <n> [--bio <b>] [--avatar <file-or-public_id>]";
run(async () => {
  const { values } = parseCli(
    { name: { type: "string" }, bio: { type: "string" }, avatar: { type: "string" } },
    USAGE,
  );
  const name = values.name?.trim();
  if (!name || name.length > 80) fail(`--name is required (1–80 characters).\n\nUsage: ${USAGE}`);
  if (values.bio && values.bio.length > 500) fail("--bio must be at most 500 characters.");
  const avatar =
    values.avatar && existsSync(values.avatar) ? await uploadImage(values.avatar) : values.avatar;
  const row = await upsertAuthor({ name, bio: values.bio, avatarPublicId: avatar });
  summary("Author upserted", [["slug", row?.slug]]);
  await revalidateTags(["posts"]);
});
