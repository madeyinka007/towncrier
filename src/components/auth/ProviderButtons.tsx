import type { Provider } from "@/server/integrations/oauth";

const LABELS: Record<Provider, string> = {
  google: "Continue with Google",
  apple: "Continue with Apple",
};

/**
 * Google and Apple sign-in as POST forms to /auth/[provider] (constitution §11.3: sign-in is a
 * POST). Our own buttons, no third-party scripts (research.md R-24). Hidden when not configured.
 */
export function ProviderButtons({
  providers,
  next,
  intent,
}: {
  providers: Provider[];
  next: string;
  intent: string | null;
}) {
  if (providers.length === 0) return null;
  return (
    <div className="flex flex-col gap-8">
      {providers.map((provider) => (
        <form key={provider} action={`/auth/${provider}`} method="post">
          <input type="hidden" name="next" value={next} />
          {intent ? <input type="hidden" name="intent" value={intent} /> : null}
          <button
            type="submit"
            className="type-button-form flex h-button w-full cursor-pointer items-center justify-center border border-heading bg-surface text-heading transition-colors duration-base hover:bg-heading hover:text-on-dark"
          >
            {LABELS[provider]}
          </button>
        </form>
      ))}
    </div>
  );
}
