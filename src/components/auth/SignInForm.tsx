import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { requestSignInLinkAction } from "@/server/actions/auth-actions";

/** Emailed-link sign-in form (FR-025). A plain POST: works without JavaScript. */
export function SignInForm({ next, intent }: { next: string; intent: string | null }) {
  return (
    <form action={requestSignInLinkAction} className="flex flex-col gap-12">
      <input type="hidden" name="next" value={next} />
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      <div aria-hidden="true" className="absolute -left-full size-0 overflow-hidden">
        <label htmlFor="sign-in-website">Website</label>
        <input id="sign-in-website" type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <TextField
        id="sign-in-email"
        name="email"
        type="email"
        label="Email address"
        autoComplete="email"
        required
        maxLength={254}
      />
      <Button type="submit" variant="form" block>
        Email me a sign-in link
      </Button>
    </form>
  );
}
