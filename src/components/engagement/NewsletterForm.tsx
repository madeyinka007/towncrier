"use client"; // useActionState shows the result in place; the form still posts without JavaScript.

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import type { NewsletterNotice, NewsletterState } from "@/server/actions/newsletter-actions";

type Action = (prev: NewsletterState, form: FormData) => Promise<NewsletterState>;

const NOTICE_TEXT: Record<NewsletterNotice, string> = {
  subscribed: "Thanks — you're subscribed.",
  invalid: "Enter a valid email address.",
  "rate-limited": "Please try again shortly.",
  error: "Something went wrong. Please try again.",
};

interface NewsletterFormProps {
  /** Path of the page the form is on; stored as `source` (constitution §8.6). */
  source: string;
  action: Action;
  layout?: "strip" | "stack";
  notice?: NewsletterNotice;
  /** Feature 002: the design names the newsletter per placement. */
  heading?: string;
  description?: string;
  /** Anchor id for links such as the header's Subscribe button. */
  anchorId?: string;
  /** Distinguishes several forms on one page (field ids must be unique). */
  instance?: string;
}

/** Newsletter signup (Locapitol Newsletter). Never sends the email to analytics. */
export function NewsletterForm({
  source,
  action,
  layout = "strip",
  notice,
  heading = "Get the Newsletter",
  description = "Subscribe to receive our top stories in your inbox.",
  anchorId,
  instance,
}: NewsletterFormProps) {
  const [state, formAction, pending] = useActionState(action, { ok: null });
  const submittedAt = state.ok === true ? state.submittedAt : null;
  useEffect(() => {
    if (submittedAt !== null) track("newsletter_subscribe", { source });
  }, [submittedAt, source]);

  const fieldId = `newsletter-email-${instance ?? layout}`;
  const status =
    state.ok === true
      ? state.message
      : state.ok === false && !state.fieldError
        ? state.message
        : !state.ok && notice
          ? NOTICE_TEXT[notice]
          : "";

  return (
    <section
      id={anchorId ?? (layout === "strip" ? "newsletter" : undefined)}
      aria-labelledby={`${fieldId}-heading`}
      className={cn(layout === "strip" ? "border border-hairline bg-surface-soft px-24 py-20" : "")}
    >
      <h2 id={`${fieldId}-heading`} className="type-section-title m-0 text-heading">
        {heading}
      </h2>
      <p className="type-small m-0 mb-12 text-body">{description}</p>
      <form
        action={formAction}
        noValidate
        className={cn(
          "flex gap-8",
          layout === "strip" ? "flex-col md:flex-row md:items-start" : "flex-col",
        )}
      >
        <input type="hidden" name="source" value={source} />
        <div aria-hidden="true" className="absolute -left-full size-0 overflow-hidden">
          <label htmlFor={`${fieldId}-company`}>Company</label>
          <input
            id={`${fieldId}-company`}
            type="text"
            name="company"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>
        <div className="flex-1">
          <TextField
            id={fieldId}
            name="email"
            type="email"
            label="Email address"
            hideLabel
            placeholder="Email address"
            autoComplete="email"
            required
            maxLength={254}
            defaultValue={state.ok === false ? state.email : ""}
            key={submittedAt ?? "form"}
            error={
              state.ok === false
                ? state.fieldError
                : notice === "invalid" && state.ok === null
                  ? NOTICE_TEXT.invalid
                  : undefined
            }
          />
        </div>
        <Button type="submit" disabled={pending} block={layout === "stack"}>
          {pending ? "Subscribing…" : "Subscribe"}
        </Button>
      </form>
      <p role="status" aria-live="polite" className="type-body m-0 mt-8 text-heading">
        {status}
      </p>
    </section>
  );
}
