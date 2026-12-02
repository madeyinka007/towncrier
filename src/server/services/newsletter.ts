import "server-only";
import { z } from "zod";
import { upsertSubscriber } from "@/server/queries/newsletter";

/** data-model.md § Validation schemas › newsletterInput (newsletter_subscribers.email ≤254, source ≤200). */
export const newsletterInput = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Enter a valid email address.")
    .pipe(z.email("Enter a valid email address.")),
  source: z
    .string()
    .max(200)
    .refine((v) => /^\/(?!\/)[\w\-./?=&%]*$/.test(v), "invalid source")
    .catch("/"),
  company: z.string().max(500).optional().default(""),
});

export type NewsletterInput = z.infer<typeof newsletterInput>;

export const SUBSCRIBED_MESSAGE = "Thanks — you're subscribed.";

/**
 * The one subscription rule (contracts/server-actions.md): new and existing addresses get the
 * same answer, unsubscribed addresses are reactivated, a filled honeypot is silently ignored.
 */
export async function subscribe(input: NewsletterInput): Promise<{ message: string }> {
  if (input.company.trim() === "") {
    await upsertSubscriber(input.email, input.source);
  }
  return { message: SUBSCRIBED_MESSAGE };
}
