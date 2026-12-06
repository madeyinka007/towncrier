import "server-only";
import { logger } from "@/lib/logger";
import type { VerifiedIdentity } from "@/server/integrations/oauth";
import {
  findAccountByEmail,
  findAccountById,
  findIdentity,
  findOrCreateAccount,
  linkIdentity,
} from "@/server/queries/readers";
import type { ReaderAccount } from "@/server/db/schema";
import { displayNameFor } from "./names";

/**
 * Account linking (research.md R-23), as a pure decision plus the query calls:
 *  1. a known (provider, subject) signs in to its account;
 *  2. else a verified email that matches an account links to it;
 *  3. else a new account is created (verified email required).
 */
export type LinkDecision =
  | { kind: "existing-identity"; accountId: string }
  | { kind: "link-by-email"; accountId: string }
  | { kind: "create" }
  | { kind: "reject"; reason: "email-not-verified" };

export function decideLink(input: {
  identityAccountId: string | null;
  emailVerified: boolean;
  emailAccountId: string | null;
}): LinkDecision {
  if (input.identityAccountId)
    return { kind: "existing-identity", accountId: input.identityAccountId };
  if (!input.emailVerified) return { kind: "reject", reason: "email-not-verified" };
  if (input.emailAccountId) return { kind: "link-by-email", accountId: input.emailAccountId };
  return { kind: "create" };
}

export class AccountLinkError extends Error {}

export async function resolveOAuthAccount(
  identity: VerifiedIdentity,
): Promise<{ account: ReaderAccount; created: boolean }> {
  const known = await findIdentity(identity.provider, identity.subject);
  const byEmail = identity.email ? await findAccountByEmail(identity.email) : null;
  const decision = decideLink({
    identityAccountId: known?.accountId ?? null,
    emailVerified: identity.emailVerified && Boolean(identity.email),
    emailAccountId: byEmail?.id ?? null,
  });
  switch (decision.kind) {
    case "existing-identity": {
      const account = await findAccountById(decision.accountId);
      if (!account) throw new AccountLinkError("identity without account");
      return { account, created: false };
    }
    case "link-by-email": {
      await linkIdentity(decision.accountId, identity.provider, identity.subject);
      logger.info("reader.identity_linked", { provider: identity.provider });
      return { account: byEmail!, created: false };
    }
    case "create": {
      // Apple sends the name only on first authorization; it never overwrites a chosen name.
      const result = await findOrCreateAccount(
        identity.email!,
        displayNameFor(identity.name, identity.email!),
      );
      await linkIdentity(result.account.id, identity.provider, identity.subject);
      return result;
    }
    default:
      throw new AccountLinkError(decision.reason);
  }
}
