import { publicEnv } from "./public-env";

/** Site-wide constants, defined once (constitution Principle III). */
export const SITE = {
  name: "Towncrier",
  tagline: "News, Policy and Leadership",
  /** Footer "about" paragraph (feature 002 design). */
  about:
    "Towncrier is an independent newsroom covering politics, business, public policy, leadership and branding. Clear reporting for readers who want the full story.",
  description:
    "Towncrier reports on politics, business, public policy, leadership and branding — clear, independent journalism for readers who want the full story.",
  url: publicEnv.NEXT_PUBLIC_SITE_URL,
  locale: "en_US",
  language: "en",
  logo: {
    onLight: "/brand/logo-inverse.png",
    onDark: "/brand/logo-primary.png",
    width: 764,
    height: 120,
  },
  /** Site-wide 1200×630 social image for pages without their own (research.md R-18). */
  defaultOgImage: "/brand/og-default.png",
  /**
   * Official social profiles. Left empty until the real accounts are confirmed; the footer and
   * Organization JSON-LD render only the entries that are set.
   */
  social: {} as {
    x?: string;
    facebook?: string;
    linkedin?: string;
    instagram?: string;
    youtube?: string;
  },
  /** Address for privacy and deletion requests. Placeholder (reserved .example domain) — replace before launch. */
  privacyContactEmail: "privacy@towncrier.example",
  /** Terms of Use path and draft flag (research.md R-33). The production deploy refuses to run
   * while `termsDraft` is true (scripts/ci/check-launch.sh). */
  termsPath: "/terms",
  termsDraft: true,
} as const;
