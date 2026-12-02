"use client"; // Needs a click handler to clear the consent cookie and reopen the banner.

import { clearConsent } from "@/lib/analytics";
import { CONSENT_RESET_EVENT } from "./consent-events";

/** Footer "Cookie settings": forget the choice and show the banner again. */
export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => {
        clearConsent();
        window.dispatchEvent(new Event(CONSENT_RESET_EVENT));
      }}
      className="type-small inline-flex min-h-touch cursor-pointer items-center border-0 bg-transparent p-0 text-body hover:underline"
    >
      Cookie settings
    </button>
  );
}
