"use server";
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { ipHashFrom } from "@/lib/ip-hash";
import { commentInput, submit } from "@/server/services/comments";
import { toActionError } from "@/server/services/errors";
import { assertWithinLimit } from "@/server/services/rate-limit";

export interface CommentFormValues {
  authorName: string;
  authorEmail: string;
  body: string;
}

/** useActionState state: an ActionResult plus the reader's values, echoed back on error. */
export type CommentFormState =
  | { ok: null }
  | { ok: true; data: { status: "pending" }; submittedAt: number }
  | {
      ok: false;
      error: { code: string; message: string; fieldErrors?: Record<string, string> };
      values: CommentFormValues;
    };

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

/** Outcome codes for the no-JavaScript Post/Redirect/Get fallback (`?comment=`). */
export type CommentNotice = "pending" | "invalid" | "rate-limited" | "error";
const RETURN_TO = /^\/article\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * contracts/server-actions.md `submitCommentAction`. With JavaScript the result comes back as
 * useActionState state. Without JavaScript (a native form POST carries no `Next-Action`
 * header) it redirects back to the article with `?comment=<outcome>` (Post/Redirect/Get), and
 * the page renders the matching notice (constitution §4.2 progressive enhancement).
 */
export async function submitCommentAction(
  prev: CommentFormState,
  form: FormData,
): Promise<CommentFormState> {
  const state = await handleSubmit(prev, form);
  const requestHeaders = await headers();
  const returnTo = text(form, "returnTo");
  if (!requestHeaders.has("next-action") && RETURN_TO.test(returnTo)) {
    const notice: CommentNotice =
      state.ok === true
        ? "pending"
        : state.ok === false && state.error.code === "VALIDATION"
          ? "invalid"
          : state.ok === false && state.error.code === "RATE_LIMITED"
            ? "rate-limited"
            : "error";
    redirect(`${returnTo}?comment=${notice}#comment-form-heading`);
  }
  return state;
}

async function handleSubmit(_prev: CommentFormState, form: FormData): Promise<CommentFormState> {
  const values: CommentFormValues = {
    authorName: text(form, "authorName").slice(0, 200),
    authorEmail: text(form, "authorEmail").slice(0, 300),
    body: text(form, "body").slice(0, 4000),
  };
  const parsed = commentInput.safeParse({
    postId: text(form, "postId"),
    ...values,
    website: text(form, "website"),
    ts: text(form, "ts"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (["authorName", "authorEmail", "body"].includes(key)) fieldErrors[key] ??= issue.message;
    }
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Please fix the highlighted fields.", fieldErrors },
      values,
    };
  }
  try {
    const ipHash = ipHashFrom(
      await headers(),
      env.TRUSTED_PROXY_HEADER,
      env.IP_HASH_SECRET,
      env.TRUSTED_PROXY_HOPS,
    );
    await assertWithinLimit("comment", ipHash);
    await assertWithinLimit("comment_daily", ipHash);
    const data = await submit(parsed.data, { ipHash, signingSecret: env.FORM_SIGNING_SECRET });
    return { ok: true, data, submittedAt: Date.now() };
  } catch (error) {
    return { ok: false, error: toActionError(error, { route: "submitCommentAction" }), values };
  }
}
