import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { ProviderButtons } from "@/components/auth/ProviderButtons";
import { SignInForm } from "@/components/auth/SignInForm";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";
import { readerAccountsEnabled } from "@/config/features";
import { SITE } from "@/config/site";
import { firstParam } from "@/lib/params";
import { safeNextPath } from "@/lib/safe-redirect";
import { confirmSignInAction } from "@/server/actions/auth-actions";
import { configuredProviders } from "@/server/integrations/oauth";
import { getCurrentReader } from "@/server/services/auth/current-reader";
import { peekLink } from "@/server/services/auth/sign-in-links";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const ERRORS: Record<string, string> = {
  email: "Enter a valid email address.",
  rate: "Please try again shortly.",
  expired: "This sign-in link has expired or has already been used. Request a new one below.",
  provider: "We couldn't sign you in with that account. Try again, or use an emailed link.",
};

/**
 * Sign-in (contracts/routes.md): one page, three states, so it stays the single `/sign-in` page
 * constitution §1.2 lists. `?sent=1` is the check-your-inbox state; `?token=` shows the confirm
 * button and never consumes the link on GET (§11.3).
 */
export default async function SignInPage({ searchParams }: Props) {
  // Request time first: the flag is a runtime setting, so it must never be read while the page
  // is prerendered at build (a build without the flag would bake a 404 into the shell).
  await connection();
  if (!readerAccountsEnabled()) notFound();
  const search = await searchParams;
  const next = safeNextPath(firstParam(search.next));
  const intent = firstParam(search.intent) ?? null;
  const token = firstParam(search.token);

  if (token) {
    const masked = await peekLink(token);
    return (
      <Shell title="Sign in">
        {masked ? (
          <form action={confirmSignInAction} className="flex flex-col gap-16">
            <input type="hidden" name="token" value={token} />
            <p className="type-body-lg m-0 text-body">
              Sign in to {SITE.name} as <strong className="text-heading">{masked}</strong>?
            </p>
            <Button type="submit" variant="form" block>
              Sign in
            </Button>
          </form>
        ) : (
          <>
            <p role="alert" className="type-body-lg m-0 text-heading">
              {ERRORS.expired}
            </p>
            <SignInForm next="/" intent={null} />
          </>
        )}
      </Shell>
    );
  }

  if (firstParam(search.sent) === "1") {
    return (
      <Shell title="Check your inbox">
        <p role="status" className="type-body-lg m-0 text-body">
          If that address can receive email, a sign-in link is on its way. It works once and expires
          in 15 minutes.
        </p>
      </Shell>
    );
  }

  if (await getCurrentReader()) redirect(next);
  const error = ERRORS[firstParam(search.error) ?? ""];
  return (
    <Shell title="Sign in">
      <p className="type-body m-0 text-body">
        Save articles and follow topics and reporters. No password needed.
      </p>
      {error ? (
        <p role="alert" className="type-body m-0 font-semibold text-heading">
          {error}
        </p>
      ) : null}
      <ProviderButtons providers={configuredProviders()} next={next} intent={intent} />
      <SignInForm next={next} intent={intent} />
      <p className="type-small m-0 text-body">
        By signing in you agree to our{" "}
        <a href="/terms" className="text-accent underline">
          Terms of Use
        </a>
        . See the{" "}
        <a href="/privacy-policy#accounts" className="text-accent underline">
          Privacy Policy
        </a>
        .
      </p>
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Container className="py-40">
      <div className="mx-auto flex max-w-[420px] flex-col gap-20">
        <h1 className="type-article-title m-0 text-heading">{title}</h1>
        {children}
      </div>
    </Container>
  );
}
