"use client"; // useActionState keeps the reader's input and shows results; still posts without JS.

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { track } from "@/lib/analytics";
import type { CommentFormState, CommentNotice } from "@/server/actions/comment-actions";

type Action = (prev: CommentFormState, form: FormData) => Promise<CommentFormState>;

interface CommentFormProps {
  postId: string;
  slug: string;
  /** Signed issue time rendered by the server (research.md R-07). */
  signedTimestamp: string;
  action: Action;
  /** Result of a no-JavaScript submission, from `?comment=` (Post/Redirect/Get). */
  notice?: CommentNotice;
}

export const AWAITING_MODERATION = "Your comment is awaiting moderation.";

const NOTICE_TEXT: Record<CommentNotice, string> = {
  pending: AWAITING_MODERATION,
  invalid: "Please enter your name and a comment of at least 2 characters, then try again.",
  "rate-limited": "Please try again shortly.",
  error: "Something went wrong. Please try again.",
};

/** Pre-moderated plain-text comments (constitution §8.5). Honeypot + signed timestamp. */
export function CommentForm({ postId, slug, signedTimestamp, action, notice }: CommentFormProps) {
  const [state, formAction, pending] = useActionState(action, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);
  const submittedAt = state.ok === true ? state.submittedAt : null;

  useEffect(() => {
    if (submittedAt === null) return;
    formRef.current?.querySelector<HTMLTextAreaElement>("textarea[name=body]")?.form?.reset();
    track("comment_submit", { post_slug: slug });
  }, [submittedAt, slug]);

  const errors = state.ok === false ? (state.error.fieldErrors ?? {}) : {};
  const values = state.ok === false ? state.values : undefined;

  return (
    <section aria-labelledby="comment-form-heading" className="flex flex-col gap-16">
      <h2 id="comment-form-heading" className="type-reply-title m-0 text-heading">
        Leave a Comment
      </h2>
      <p className="type-small m-0 text-meta">
        Comments are reviewed before they appear. Your email is optional and never shown.
      </p>
      <form ref={formRef} action={formAction} className="flex flex-col gap-16" noValidate>
        <input type="hidden" name="postId" value={postId} />
        <input type="hidden" name="ts" value={signedTimestamp} />
        <input type="hidden" name="returnTo" value={`/article/${slug}`} />
        {/* Honeypot: invisible to people and assistive tech; bots tend to fill it. */}
        <div aria-hidden="true" className="absolute -left-full size-0 overflow-hidden">
          <label htmlFor="comment-website">Website</label>
          <input
            id="comment-website"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>
        <TextField
          id="comment-body"
          name="body"
          label="Comment"
          multiline
          required
          maxLength={2000}
          variant="form"
          defaultValue={values?.body ?? ""}
          error={errors.body}
          key={`body-${submittedAt ?? "x"}`}
        />
        <div className="grid gap-16 md:grid-cols-2">
          <TextField
            id="comment-name"
            name="authorName"
            label="Name"
            required
            maxLength={80}
            autoComplete="name"
            variant="form"
            defaultValue={values?.authorName ?? ""}
            error={errors.authorName}
          />
          <TextField
            id="comment-email"
            name="authorEmail"
            type="email"
            label="Email (optional, never shown)"
            maxLength={254}
            autoComplete="email"
            variant="form"
            defaultValue={values?.authorEmail ?? ""}
            error={errors.authorEmail}
          />
        </div>
        <div className="flex flex-wrap items-center gap-16">
          <Button type="submit" variant="form" disabled={pending}>
            {pending ? "Posting…" : "Post comment"}
          </Button>
          <p role="status" aria-live="polite" className="type-body m-0 text-heading">
            {state.ok === true
              ? AWAITING_MODERATION
              : state.ok === false
                ? Object.keys(errors).length
                  ? ""
                  : state.error.message
                : notice
                  ? NOTICE_TEXT[notice]
                  : ""}
          </p>
        </div>
      </form>
    </section>
  );
}
