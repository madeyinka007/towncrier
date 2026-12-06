"use server";
import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/config/env";
import { readerAccountsEnabled } from "@/config/features";
import { ipHashFrom } from "@/lib/ip-hash";
import { logger } from "@/lib/logger";
import { safeNextPath } from "@/lib/safe-redirect";
import { signIntent, type Intent } from "@/lib/signed-intent";
import { setFollow } from "@/server/queries/follows";
import { deleteAccount, updateDisplayName } from "@/server/queries/readers";
import { setSaved } from "@/server/queries/saved";
import { getCurrentReader } from "@/server/services/auth/current-reader";
import { isFollowableTarget, isPublicPostId } from "@/server/services/auth/intents";
import { endSession, sessionCookieName } from "@/server/services/auth/sessions";
import { isWithinLimit } from "@/server/services/rate-limit";

/**
 * Save, Follow and account actions (contracts/server-actions.md, FR-027–FR-030). Form POSTs that
 * redirect back to `next`, so they work without JavaScript. A signed-out reader is sent to
 * sign in with a signed intent and returns with the action done (FR-029).
 */
const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};
const uuid = z.uuid();

async function withinAccountLimit(accountId: string): Promise<boolean> {
  // Keys combine the action, the IP hash and the account (constitution §11.4).
  const ipHash = ipHashFrom(
    await headers(),
    env.TRUSTED_PROXY_HEADER,
    env.IP_HASH_SECRET,
    env.TRUSTED_PROXY_HOPS,
  );
  return isWithinLimit("account_write", `${ipHash}:${accountId}`);
}

function toSignIn(next: string, intent: Intent | null): never {
  const qs = new URLSearchParams({ next });
  if (intent) qs.set("intent", signIntent(intent, env.AUTH_SECRET ?? ""));
  redirect(`/sign-in?${qs.toString()}`);
}

export async function toggleSaveAction(form: FormData): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const next = safeNextPath(text(form, "next"));
  const postId = uuid.safeParse(text(form, "postId"));
  const on = text(form, "mode") !== "off";
  if (!postId.success || !(await isPublicPostId(postId.data))) redirect(next);
  const reader = await getCurrentReader();
  if (!reader) toSignIn(next, on ? { kind: "save", postId: postId.data } : null);
  if (await withinAccountLimit(reader.id)) await setSaved(reader.id, postId.data, on);
  redirect(next);
}

export async function toggleFollowAction(form: FormData): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const next = safeNextPath(text(form, "next"));
  const type = z.enum(["topic", "author"]).safeParse(text(form, "targetType"));
  const id = uuid.safeParse(text(form, "targetId"));
  const on = text(form, "mode") !== "off";
  if (!type.success || !id.success) redirect(next);
  const target = { type: type.data, id: id.data };
  if (!(await isFollowableTarget(target))) redirect(next);
  const reader = await getCurrentReader();
  if (!reader) toSignIn(next, on ? { kind: "follow", target: target.type, id: target.id } : null);
  if (await withinAccountLimit(reader.id)) await setFollow(reader.id, target, on);
  redirect(next);
}

export async function updateDisplayNameAction(form: FormData): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const reader = await getCurrentReader();
  if (!reader) redirect("/sign-in?next=/account");
  const name = z.string().trim().min(1).max(80).safeParse(text(form, "displayName"));
  if (!name.success) redirect("/account?name=invalid");
  if (await withinAccountLimit(reader.id)) await updateDisplayName(reader.id, name.data);
  redirect("/account?name=saved");
}

export async function deleteAccountAction(form: FormData): Promise<void> {
  if (!readerAccountsEnabled()) notFound();
  const reader = await getCurrentReader();
  if (!reader) redirect("/sign-in?next=/account");
  if (text(form, "confirm") !== "delete") redirect("/account?delete=confirm");
  const store = await cookies();
  await endSession(store.get(sessionCookieName())?.value);
  await deleteAccount(reader.id);
  store.delete(sessionCookieName());
  logger.info("reader.account_deleted", { event: crypto.randomUUID() });
  redirect("/?account=deleted");
}
