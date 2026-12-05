import { env } from "@/config/env";
import { signTimestamp } from "@/lib/form-signature";
import { submitTipAction, type TipNotice } from "@/server/actions/tip-actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

const VARIANTS = {
  category: {
    eyebrow: "Got a tip?",
    heading: (name: string) => `Know something about ${name} we should look into?`,
    body: "Tell our reporters. We read every message and can keep you anonymous.",
    cta: "Send a tip",
  },
  topic: {
    eyebrow: "Share your story",
    heading: (name: string) => `How is ${name} affecting you?`,
    body: "Tell our reporters. We read every message and can keep you anonymous.",
    cta: "Get in touch",
  },
  author: {
    eyebrow: "Send a tip",
    heading: (name: string) => `Send ${name} a tip`,
    body: "Your message goes to the newsroom with this reporter named. We can keep you anonymous.",
    cta: "Send a tip",
  },
} as const;

const NOTICE_TEXT: Record<TipNotice, string> = {
  sent: "Thanks — your tip has reached the newsroom.",
  invalid: "Please check your message (at least 10 characters) and try again.",
  "rate-limited": "Please try again shortly.",
  error: "Something went wrong. Please try again.",
};

/**
 * Tip form panel (FR-022, constitution §8.9; §5.5 TipPanel). A Server Component: the form posts
 * to `submitTipAction`, which redirects back here with `?tip=`, so it works without JavaScript and
 * ships no client code. The form sits in a native disclosure behind the call to action.
 */
export function TipPanel({
  variant,
  name,
  source,
  authorId,
  notice,
}: {
  variant: keyof typeof VARIANTS;
  /** Category, topic or author name used in the heading. */
  name: string;
  /** Path of the page (stored as the tip's `source`). */
  source: string;
  authorId?: string;
  notice?: TipNotice;
}) {
  const copy = VARIANTS[variant];
  const id = `tip-${variant}`;
  return (
    <section
      id="tip"
      aria-labelledby={`${id}-heading`}
      className="flex scroll-mt-30 flex-col gap-12 border border-hairline border-t-accent bg-surface-soft px-24 py-30"
    >
      <span className="type-caption text-accent">{copy.eyebrow}</span>
      <h2 id={`${id}-heading`} className="type-reply-title m-0 text-heading">
        {copy.heading(name)}
      </h2>
      <p className="type-body m-0 text-body">{copy.body}</p>
      {notice ? (
        <p role="status" className="type-body m-0 font-semibold text-heading">
          {NOTICE_TEXT[notice]}
        </p>
      ) : null}
      <details open={notice === "invalid" || notice === "error" || undefined} className="group">
        <summary className="type-button inline-flex h-button cursor-pointer list-none items-center bg-accent px-20 text-on-accent transition-shadow duration-base hover:shadow-press [&::-webkit-details-marker]:hidden">
          {copy.cta}
        </summary>
        <form action={submitTipAction} className="mt-16 flex flex-col gap-12">
          <input type="hidden" name="source" value={source} />
          <input type="hidden" name="ts" value={signTimestamp(env.FORM_SIGNING_SECRET)} />
          {authorId ? <input type="hidden" name="authorId" value={authorId} /> : null}
          <div aria-hidden="true" className="absolute -left-full size-0 overflow-hidden">
            <label htmlFor={`${id}-website`}>Website</label>
            <input
              id={`${id}-website`}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </div>
          <TextField
            id={`${id}-message`}
            name="message"
            label="Your message"
            multiline
            required
            minLength={10}
            maxLength={5000}
            rows={5}
            className="h-auto py-8"
          />
          <TextField
            id={`${id}-name`}
            name="name"
            label="Name (optional)"
            autoComplete="name"
            maxLength={80}
          />
          <TextField
            id={`${id}-email`}
            name="contactEmail"
            type="email"
            label="Email (optional, so we can reply)"
            autoComplete="email"
            maxLength={254}
          />
          <p className="type-small m-0 text-body">
            Tips are kept for up to 12 months. See our{" "}
            <a href="/privacy-policy#tips" className="text-accent underline">
              privacy policy
            </a>
            .
          </p>
          <Button type="submit" variant="form" className="self-start">
            {copy.cta}
          </Button>
        </form>
      </details>
    </section>
  );
}
