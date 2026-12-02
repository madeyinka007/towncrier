import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  type AnalyticsEventName,
  type AnalyticsEvents,
  type ConsentChoice,
} from "@/config/analytics-events";

/**
 * Consent-gated GA4 (constitution §10.1, research.md R-10). `track()` is a no-op unless the
 * visitor accepted analytics AND gtag exists (GA loads only in production with an ID).
 * The only module that calls gtag.
 */
type Gtag = (...args: unknown[]) => void;

function gtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  const fn = (window as unknown as { gtag?: Gtag }).gtag;
  return typeof fn === "function" ? fn : null;
}

export function readConsent(
  cookieString: string = typeof document === "undefined" ? "" : document.cookie,
): ConsentChoice | null {
  const match = new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=(granted|denied)(?:;|$)`).exec(
    cookieString,
  );
  return (match?.[1] as ConsentChoice | undefined) ?? null;
}

export function hasAnalyticsConsent(): boolean {
  return readConsent() === "granted";
}

/** Stores the choice for 180 days and updates Consent Mode. Ad signals stay denied always. */
export function setConsent(choice: ConsentChoice): void {
  const secure =
    typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${choice}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
  gtag()?.("consent", "update", {
    analytics_storage: choice,
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
}

/** Clears the choice so the banner shows again ("Cookie settings"). */
export function clearConsent(): void {
  document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
}

export function track<E extends AnalyticsEventName>(event: E, params: AnalyticsEvents[E]): void {
  if (!hasAnalyticsConsent()) return;
  gtag()?.("event", event, params);
}

/**
 * Inline <head> script: Consent Mode v2 defaults (all denied) set BEFORE GA loads, restored to
 * granted only for a visitor who already accepted. Rendered with the CSP nonce.
 */
export function consentDefaultsScript(): string {
  return [
    "window.dataLayer=window.dataLayer||[];",
    "window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};",
    "var g=/(?:^|;\\s*)" +
      CONSENT_COOKIE +
      "=granted(?:;|$)/.test(document.cookie)?'granted':'denied';",
    "window.gtag('consent','default',{analytics_storage:g,ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});",
  ].join("");
}
