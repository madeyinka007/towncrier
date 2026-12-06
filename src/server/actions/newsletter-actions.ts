"use server";
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { ipHashFrom } from "@/lib/ip-hash";
import { toActionError } from "@/server/services/errors";
import { newsletterInput, subscribe } from "@/server/services/newsletter";
import { assertWithinLimit } from "@/server/services/rate-limit";

export type NewsletterNotice = "subscribed" | "invalid" | "rate-limited" | "error";

export type NewsletterState =
  | { ok: null }
  | { ok: true; message: string; submittedAt: number }
  | { ok: false; code: string; message: string; fieldError?: string; email: string };

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

async function handle(form: FormData): Promise<NewsletterState> {
  const email = text(form, "email").slice(0, 400);
  const parsed = newsletterInput.safeParse({
    email,
    source: text(form, "source"),
    company: text(form, "company"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Enter a valid email address.",
      fieldError: "Enter a valid email address.",
      email,
    };
  }
  try {
    const ipHash = ipHashFrom(
      await headers(),
      env.TRUSTED_PROXY_HEADER,
      env.IP_HASH_SECRET,
      env.TRUSTED_PROXY_HOPS,
    );
    await assertWithinLimit("newsletter", ipHash);
    const { message } = await subscribe(parsed.data);
    return { ok: true, message, submittedAt: Date.now() };
  } catch (error) {
    const e = toActionError(error, { route: "subscribeNewsletterAction" });
    return { ok: false, code: e.code, message: e.message, email };
  }
}

/**
 * contracts/server-actions.md `subscribeNewsletterAction`. Same success message for new and
 * existing addresses. Without JavaScript it redirects back to the source page with
 * `?newsletter=<outcome>` (Post/Redirect/Get, research.md R-07).
 */
export async function subscribeNewsletterAction(
  _prev: NewsletterState,
  form: FormData,
): Promise<NewsletterState> {
  const state = await handle(form);
  if (!(await headers()).has("next-action")) {
    const source = newsletterInput.shape.source.parse(text(form, "source"));
    const notice: NewsletterNotice =
      state.ok === true
        ? "subscribed"
        : state.ok === false && state.code === "VALIDATION"
          ? "invalid"
          : state.ok === false && state.code === "RATE_LIMITED"
            ? "rate-limited"
            : "error";
    const [pathOnly = "/"] = source.split("?");
    redirect(`${pathOnly}?newsletter=${notice}#newsletter`);
  }
  return state;
}
