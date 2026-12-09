"use server";

import "server-only";
import { moderate } from "@/server/services/comments";
import type { ActionState } from "./guard";
import { runManageAction, text } from "./run";

const STATUSES = ["approved", "rejected", "spam"] as const;
/** The list the editor came from; only known values reach the redirect. */
const FROM = ["pending", ...STATUSES] as const;

/** Approve, reject or mark a reader comment as spam (feature 003 FR-014). */
export async function moderateCommentAction(_prev: unknown, form: FormData): Promise<ActionState> {
  return runManageAction("moderate_comment", form, async (ctx) => {
    const id = text(form, "id");
    const status = STATUSES.find((s) => s === text(form, "status"));
    if (!status || !/^[0-9a-f-]{36}$/i.test(id)) {
      return { ok: false, errors: { _form: "Unknown comment or status." } };
    }
    const postIds = await moderate([id], status, ctx);
    return {
      tags: ["posts", ...postIds.map((p) => `post:${p}`)],
      redirectTo: `/manage/comments?status=${FROM.find((f) => f === text(form, "from")) ?? "pending"}`,
      entity: "comment",
      id,
    };
  });
}
