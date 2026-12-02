import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { newsletterSubscribers } from "@/server/db/schema";

/**
 * Upsert by lower(email): new → inserted active; existing → reactivated with fresh consent and
 * source (constitution §8.6). The caller never learns which happened.
 */
export async function upsertSubscriber(
  email: string,
  source: string,
  now: Date = new Date(),
): Promise<void> {
  await db.execute(sql`
    insert into ${newsletterSubscribers} (email, status, consent_at, source, created_at, updated_at)
    values (${email}, 'active', ${now}, ${source}, ${now}, ${now})
    on conflict (lower(email)) do update
      set status = 'active', consent_at = excluded.consent_at, source = excluded.source, updated_at = excluded.updated_at
  `);
}

export async function setSubscriberStatus(
  email: string,
  status: "active" | "unsubscribed",
): Promise<boolean> {
  const rows = await db
    .update(newsletterSubscribers)
    .set({ status })
    .where(eq(sql`lower(${newsletterSubscribers.email})`, email.trim().toLowerCase()))
    .returning({ id: newsletterSubscribers.id });
  return rows.length > 0;
}

export async function listSubscribers(status?: "active" | "unsubscribed") {
  return db
    .select({
      email: newsletterSubscribers.email,
      status: newsletterSubscribers.status,
      consentAt: newsletterSubscribers.consentAt,
      source: newsletterSubscribers.source,
    })
    .from(newsletterSubscribers)
    .where(status ? eq(newsletterSubscribers.status, status) : undefined)
    .orderBy(asc(newsletterSubscribers.createdAt));
}
