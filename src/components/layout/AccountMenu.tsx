import Link from "next/link";
import { Suspense } from "react";
import { readerAccountsEnabled } from "@/config/features";
import { Icon } from "@/components/ui/icons/Icon";
import { signOutAction } from "@/server/actions/auth-actions";
import { getCurrentReader } from "@/server/services/auth/current-reader";

const item = "type-label block px-16 py-8 text-heading hover:bg-surface-hover hover:text-accent";

function LoginLink() {
  return (
    <Link
      href="/sign-in"
      className="type-small hidden min-h-touch items-center gap-6 text-body hover:text-accent md:inline-flex"
    >
      <Icon name="user" />
      Login
    </Link>
  );
}

async function AccountState() {
  const reader = await getCurrentReader();
  if (!reader) return <LoginLink />;
  return (
    // Native disclosure: no JavaScript (research.md R-30).
    <details className="relative">
      <summary className="type-small inline-flex min-h-touch cursor-pointer list-none items-center gap-6 text-heading hover:text-accent [&::-webkit-details-marker]:hidden">
        <Icon name="user" />
        <span className="max-w-[12ch] truncate">{reader.displayName}</span>
      </summary>
      <div className="absolute right-0 z-20 mt-8 min-w-[180px] border border-border bg-surface py-8">
        <Link href="/account/saved" className={item}>
          Saved
        </Link>
        <Link href="/account/following" className={item}>
          Following
        </Link>
        <Link href="/account" className={item}>
          Account
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            className={`${item} w-full cursor-pointer border-0 bg-transparent text-left`}
          >
            Sign out
          </button>
        </form>
      </div>
    </details>
  );
}

/**
 * Header account slot (FR-001): Login when signed out, a menu with Saved, Following, Account and
 * Sign out when signed in. Reader state streams in <Suspense>; the fallback is the signed-out
 * link, so the cached page is identical for everyone (research.md R-26).
 */
export function AccountMenu() {
  if (!readerAccountsEnabled()) return null;
  return (
    <Suspense fallback={<LoginLink />}>
      <AccountState />
    </Suspense>
  );
}
