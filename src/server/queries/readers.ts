import "server-only";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  readerAccounts,
  readerIdentities,
  readerSessions,
  signInTokens,
  type ReaderAccount,
} from "@/server/db/schema";

/** Reader account storage (data-model.md § Migration 0007). Never cached (constitution §4.3). */
export async function findAccountByEmail(email: string): Promise<ReaderAccount | null> {
  const [row] = await db
    .select()
    .from(readerAccounts)
    .where(sql`lower(${readerAccounts.email}) = lower(${email})`)
    .limit(1);
  return row ?? null;
}

export async function findAccountById(id: string): Promise<ReaderAccount | null> {
  const [row] = await db.select().from(readerAccounts).where(eq(readerAccounts.id, id)).limit(1);
  return row ?? null;
}

/** Creates the account for a verified email, or returns the existing one (race-safe). */
export async function findOrCreateAccount(
  email: string,
  displayName: string,
): Promise<{ account: ReaderAccount; created: boolean }> {
  const existing = await findAccountByEmail(email);
  if (existing) return { account: existing, created: false };
  const [inserted] = await db
    .insert(readerAccounts)
    .values({ email, displayName })
    .onConflictDoNothing()
    .returning();
  if (inserted) return { account: inserted, created: true };
  const raced = await findAccountByEmail(email);
  if (!raced) throw new Error("account upsert failed");
  return { account: raced, created: false };
}

export async function findIdentity(provider: "google" | "apple", subject: string) {
  const [row] = await db
    .select({ accountId: readerIdentities.accountId })
    .from(readerIdentities)
    .where(and(eq(readerIdentities.provider, provider), eq(readerIdentities.subject, subject)))
    .limit(1);
  return row ?? null;
}

export async function linkIdentity(
  accountId: string,
  provider: "google" | "apple",
  subject: string,
): Promise<void> {
  await db.insert(readerIdentities).values({ accountId, provider, subject }).onConflictDoNothing();
}

export async function listIdentities(accountId: string) {
  return db
    .select({ provider: readerIdentities.provider, createdAt: readerIdentities.createdAt })
    .from(readerIdentities)
    .where(eq(readerIdentities.accountId, accountId));
}

export async function updateDisplayName(accountId: string, displayName: string): Promise<void> {
  await db.update(readerAccounts).set({ displayName }).where(eq(readerAccounts.id, accountId));
}

/** Hard delete; identities, sessions, saved articles and follows cascade (FR-030). */
export async function deleteAccount(accountId: string): Promise<boolean> {
  const rows = await db
    .delete(readerAccounts)
    .where(eq(readerAccounts.id, accountId))
    .returning({ id: readerAccounts.id });
  return rows.length > 0;
}

// Sessions -------------------------------------------------------------------------------------

export async function insertSession(values: typeof readerSessions.$inferInsert): Promise<void> {
  await db.insert(readerSessions).values(values);
}

export async function findSession(tokenHash: string) {
  const [row] = await db
    .select({
      tokenHash: readerSessions.tokenHash,
      createdAt: readerSessions.createdAt,
      expiresAt: readerSessions.expiresAt,
      account: readerAccounts,
    })
    .from(readerSessions)
    .innerJoin(readerAccounts, eq(readerAccounts.id, readerSessions.accountId))
    .where(eq(readerSessions.tokenHash, tokenHash))
    .limit(1);
  return row ?? null;
}

export async function extendSession(tokenHash: string, expiresAt: Date): Promise<void> {
  await db.update(readerSessions).set({ expiresAt }).where(eq(readerSessions.tokenHash, tokenHash));
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await db.delete(readerSessions).where(eq(readerSessions.tokenHash, tokenHash));
}

// Emailed sign-in links ------------------------------------------------------------------------

export async function insertSignInToken(values: typeof signInTokens.$inferInsert): Promise<void> {
  await db.insert(signInTokens).values(values);
}

/** Masked display of an unused, unexpired link's email (confirm page). Does not consume it. */
export async function peekSignInToken(tokenHash: string, now: Date) {
  const [row] = await db
    .select({ email: signInTokens.email })
    .from(signInTokens)
    .where(
      and(
        eq(signInTokens.tokenHash, tokenHash),
        isNull(signInTokens.usedAt),
        gt(signInTokens.expiresAt, now),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Consumes a link atomically: exactly one concurrent caller gets the row back (research.md R-22).
 */
export async function consumeSignInToken(tokenHash: string, now: Date) {
  const [row] = await db
    .update(signInTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(signInTokens.tokenHash, tokenHash),
        isNull(signInTokens.usedAt),
        gt(signInTokens.expiresAt, now),
      ),
    )
    .returning({
      email: signInTokens.email,
      intent: signInTokens.intent,
      nextPath: signInTokens.nextPath,
    });
  return row ?? null;
}

/** Prune: expired or used sign-in links, and expired sessions. */
export async function pruneReaderTokens(now: Date): Promise<{ tokens: number; sessions: number }> {
  const tokens = await db
    .delete(signInTokens)
    .where(or(lt(signInTokens.expiresAt, now), sql`${signInTokens.usedAt} IS NOT NULL`))
    .returning({ t: signInTokens.tokenHash });
  const sessions = await db
    .delete(readerSessions)
    .where(lt(readerSessions.expiresAt, now))
    .returning({ t: readerSessions.tokenHash });
  return { tokens: tokens.length, sessions: sessions.length };
}

export async function readerCounts() {
  const result = await db.execute<{
    accounts: number;
    recent: number;
    saved: number;
    follows: number;
  }>(sql`select
      (select count(*)::int from reader_accounts) as accounts,
      (select count(*)::int from reader_accounts where created_at > now() - interval '7 days') as recent,
      (select count(*)::int from saved_articles) as saved,
      (select count(*)::int from follows) as follows`);
  return result.rows[0];
}
