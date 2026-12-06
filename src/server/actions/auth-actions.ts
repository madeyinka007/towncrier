"use server";
import "server-only";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/config/env";
import { readerAccountsEnabled } from "@/config/features";
import { ipHashFrom } from "@/lib/ip-hash";
import { logger } from "@/lib/logger";
import { safeNextPath } from "@/lib/safe-redirect";
import { verifyIntent } from "@/lib/signed-intent";
import { isWithinLimit } from "@/server/services/rate-limit";
import { applyIntent } from "@/server/services/auth/intents";
import {
  createSession,
  endSession,
  sessionCookie,
  sessionCookieName,
} from "@/server/services/auth/sessions";
import { confirmLink, prepareSignInLink } from "@/server/services/auth/sign-in-links";

/**
 * Sign-in Server Actions (contracts/server-actions.md, constitution §8.8, §11.3). All are form
 * POSTs that end in a redirect, so they work without JavaScript. Every one is 404 while reader
 * accounts are disabled (research.md R-19).
 */
const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

function signInUrl(params: Record<string, string | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `/sign-in?${s}` : "/sign-in";
}

export async function requestSignInLinkAction(form: FormData): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const next = safeNextPath(text(form, "next"));
  const rawIntent = text(form, "intent");
  const intent = verifyIntent(rawIntent, env.AUTH_SECRET ?? "");
  const email = emailSchema.safeParse(text(form, "email"));
  if (!email.success || text(form, "website") !== "") {
    redirect(signInUrl({ error: "email", next, intent: rawIntent || null }));
  }
  const ipHash = ipHashFrom(
    await headers(),
    env.TRUSTED_PROXY_HEADER,
    env.IP_HASH_SECRET,
    env.TRUSTED_PROXY_HOPS,
  );
  if (!(await isWithinLimit("sign_in_ip", ipHash))) {
    redirect(signInUrl({ error: "rate", next, intent: rawIntent || null }));
  }
  const send = await prepareSignInLink({ email: email.data, nextPath: next, intent });
  // Sent after the response, so its timing never reveals whether the email has an account.
  if (send) after(send);
  redirect("/sign-in?sent=1");
}

export async function confirmSignInAction(form: FormData): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const confirmed = await confirmLink(text(form, "token"));
  if (!confirmed) {
    logger.warn("reader.sign_in_failed", { reason: "invalid-link" });
    redirect("/sign-in?error=expired");
  }
  const token = await createSession(confirmed.account.id);
  (await cookies()).set(sessionCookie(token));
  await applyIntent(confirmed.account.id, confirmed.intent);
  if (confirmed.created) logger.info("reader.account_created", { method: "email" });
  logger.info("reader.signed_in", { method: "email" });
  redirect(safeNextPath(confirmed.nextPath));
}

export async function signOutAction(): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const store = await cookies();
  await endSession(store.get(sessionCookieName())?.value);
  store.delete(sessionCookieName());
  logger.info("reader.signed_out", {});
  redirect("/");
}
