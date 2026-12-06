"use server";
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { ipHashFrom } from "@/lib/ip-hash";
import { logger } from "@/lib/logger";
import { RateLimitedError, ValidationError } from "@/server/services/errors";
import { assertWithinLimit } from "@/server/services/rate-limit";
import { submitTip, TIP_SOURCE, tipInput } from "@/server/services/tips";

/** Outcome shown by the tip panel from `?tip=` (contracts/server-actions.md `submitTip`). */
export type TipNotice = "sent" | "invalid" | "rate-limited" | "error";

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

/**
 * Tip forms post here with or without JavaScript and always come back to the page they were
 * sent from (Post/Redirect/Get), so the panel needs no client code (research.md R-28, R-30).
 */
export async function submitTipAction(form: FormData): Promise<void> {
  const source = text(form, "source");
  const returnTo = TIP_SOURCE.test(source) ? source : "/";
  const notice = await handle(form);
  redirect(`${returnTo}?tip=${notice}#tip`);
}

async function handle(form: FormData): Promise<TipNotice> {
  const parsed = tipInput.safeParse({
    message: text(form, "message").slice(0, 6000),
    name: text(form, "name").slice(0, 200),
    contactEmail: text(form, "contactEmail").slice(0, 300),
    authorId: text(form, "authorId"),
    source: text(form, "source"),
    website: text(form, "website"),
    ts: text(form, "ts"),
  });
  if (!parsed.success) return "invalid";
  try {
    const ipHash = ipHashFrom(
      await headers(),
      env.TRUSTED_PROXY_HEADER,
      env.IP_HASH_SECRET,
      env.TRUSTED_PROXY_HOPS,
    );
    await assertWithinLimit("tip", ipHash);
    await submitTip(parsed.data, { ipHash, signingSecret: env.FORM_SIGNING_SECRET });
    return "sent";
  } catch (error) {
    if (error instanceof ValidationError) return "invalid";
    if (error instanceof RateLimitedError) return "rate-limited";
    logger.error("Tip submission failed", { error, route: "submitTipAction" });
    return "error";
  }
}
