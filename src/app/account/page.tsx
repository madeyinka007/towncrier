import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TextField } from "@/components/ui/TextField";
import { firstParam } from "@/lib/params";
import { signOutAction } from "@/server/actions/auth-actions";
import { deleteAccountAction, updateDisplayNameAction } from "@/server/actions/reader-actions";
import { listIdentities } from "@/server/queries/readers";
import { requireReader } from "./require-reader";

export const metadata: Metadata = { title: "Your account" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Account settings (FR-025, FR-030): display name, sign-in methods, sign out, delete account. */
export default async function AccountPage({ searchParams }: Props) {
  const reader = await requireReader("/account");
  const [identities, search] = await Promise.all([listIdentities(reader.id), searchParams]);
  const nameNotice = firstParam(search.name);
  const deleteNotice = firstParam(search.delete);
  return (
    <div className="flex max-w-[560px] flex-col gap-40">
      <h1 className="type-article-title m-0 text-heading">Your account</h1>
      <section aria-labelledby="profile-heading" className="flex flex-col gap-12">
        <SectionHeading id="profile-heading">Profile</SectionHeading>
        <p className="type-body m-0 text-body">
          Signed in as <strong className="text-heading">{reader.email}</strong>
          {identities.length
            ? ` · also linked to ${identities.map((i) => (i.provider === "google" ? "Google" : "Apple")).join(" and ")}`
            : null}
        </p>
        <form action={updateDisplayNameAction} className="flex flex-col gap-12">
          <TextField
            id="display-name"
            name="displayName"
            label="Display name"
            defaultValue={reader.displayName}
            required
            maxLength={80}
            error={nameNotice === "invalid" ? "Enter 1–80 characters." : undefined}
          />
          <Button type="submit" variant="form" className="self-start">
            Save name
          </Button>
          {nameNotice === "saved" ? (
            <p role="status" className="type-body m-0 text-heading">
              Saved.
            </p>
          ) : null}
        </form>
      </section>
      <section aria-labelledby="session-heading" className="flex flex-col gap-12">
        <SectionHeading id="session-heading">Sign out</SectionHeading>
        <form action={signOutAction}>
          <Button type="submit" variant="form">
            Sign out
          </Button>
        </form>
      </section>
      <section aria-labelledby="delete-heading" className="flex flex-col gap-12">
        <SectionHeading id="delete-heading">Delete account</SectionHeading>
        <p className="type-body m-0 text-body">
          This removes your account, saved articles and follows. Comments you have posted stay as
          they are. It can&apos;t be undone.
        </p>
        <form action={deleteAccountAction} className="flex flex-col gap-12">
          <TextField
            id="delete-confirm"
            name="confirm"
            label='Type "delete" to confirm'
            autoComplete="off"
            error={deleteNotice === "confirm" ? 'Type "delete" to confirm.' : undefined}
          />
          <Button type="submit" variant="form" className="self-start">
            Delete my account
          </Button>
        </form>
      </section>
    </div>
  );
}
