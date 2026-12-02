/**
 * The only GA4 event names and params the site sends (contracts/analytics-events.md, §10.1).
 * Never add names, emails or comment text to any params.
 */
export type ShareMethod =
  "facebook" | "x" | "linkedin" | "whatsapp" | "email" | "copy_link" | "native";

export interface AnalyticsEvents {
  article_like: { post_slug: string };
  article_share: { method: ShareMethod; post_slug: string };
  comment_submit: { post_slug: string };
  newsletter_subscribe: { source: string };
  search: { search_term: string };
  article_read_75: { post_slug: string };
  web_vitals: { metric_name: string; value: number; metric_id: string };
}

export type AnalyticsEventName = keyof AnalyticsEvents;

export const CONSENT_COOKIE = "tc_consent";
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
export type ConsentChoice = "granted" | "denied";
