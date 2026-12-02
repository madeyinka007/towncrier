"use client"; // Needs click handlers and cookie writes for the analytics consent choice (§10.1).

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { setConsent } from "@/lib/analytics";
import type { ConsentChoice } from "@/config/analytics-events";

import { CONSENT_RESET_EVENT } from "./consent-events";

export { CONSENT_RESET_EVENT };

/**
 * Non-modal bottom bar (contracts/analytics-events.md): Accept / Decline / privacy link.
 * Keyboard reachable, never traps focus. `initialChoice` comes from the server so returning
 * visitors never see a flash of the banner.
 */
export function ConsentBanner({ initialChoice }: { initialChoice: ConsentChoice | null }) {
  const [open, setOpen] = useState(initialChoice === null);

  useEffect(() => {
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_RESET_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_RESET_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (choice: ConsentChoice) => {
    setConsent(choice);
    setOpen(false);
  };

  return (
    <section
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border-light bg-surface-soft"
    >
      <div className="mx-auto flex max-w-content flex-col gap-12 px-container py-16 md:flex-row md:items-center md:justify-between lg:px-0">
        <p className="type-body m-0 text-body">
          We use analytics cookies to understand what you read.{" "}
          <Link href="/privacy-policy" className="text-heading underline">
            Privacy policy
          </Link>
        </p>
        <div className="flex shrink-0 gap-8">
          <Button onClick={() => choose("granted")}>Accept</Button>
          <Button onClick={() => choose("denied")}>Decline</Button>
        </div>
      </div>
    </section>
  );
}
