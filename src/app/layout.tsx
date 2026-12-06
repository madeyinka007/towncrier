import type { Metadata, Viewport } from "next";
import { Cardo, Public_Sans } from "next/font/google";
import { GoogleAnalytics } from "@next/third-parties/google";
import { cookies, headers } from "next/headers";
import Script from "next/script";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { preconnect } from "react-dom";
import { SITE } from "@/config/site";
import { Footer } from "@/components/layout/Footer";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { Header } from "@/components/layout/Header";
import { LazyConsentBanner } from "@/components/layout/LazyConsentBanner";
import { CookieSettingsButton } from "@/components/layout/CookieSettingsButton";
import { SkipLink } from "@/components/layout/SkipLink";
import { LazyWebVitals } from "@/components/analytics/LazyWebVitals";
import { publicEnv } from "@/config/public-env";
import { CONSENT_COOKIE, type ConsentChoice } from "@/config/analytics-events";
import { consentDefaultsScript } from "@/lib/analytics";
import { listNavCategories } from "@/server/queries/categories";
import { listLatestPosts } from "@/server/queries/posts";
import { NewsletterForm } from "@/components/engagement/NewsletterForm";
import { subscribeNewsletterAction } from "@/server/actions/newsletter-actions";
import "@/styles/globals.css";

/**
 * Every route renders per request so each response carries a fresh CSP nonce (research.md R-02).
 * Data is still cached underneath with `"use cache"`. `instant = false` allows the blocking render.
 */
export const instant = false;

// Fonts are self-hosted at build; no runtime Google Fonts requests (constitution §3.1, §5.3).
const cardo = Cardo({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-cardo",
});
const publicSans = Public_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-public-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { siteName: SITE.name, locale: SITE.locale, type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

/** GA4 loads only in production builds with a measurement ID (constitution §10.1). */
const GA_ID =
  process.env.NODE_ENV === "production" ? publicEnv.NEXT_PUBLIC_GA_MEASUREMENT_ID : undefined;

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page's LCP image comes from Cloudinary: open the connection early (constitution §10.3).
  preconnect("https://res.cloudinary.com");
  await connection();
  const [categories, recent, requestHeaders, cookieStore] = await Promise.all([
    listNavCategories(),
    listLatestPosts(3),
    headers(),
    cookies(),
  ]);
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const pathname = requestHeaders.get("x-pathname") ?? "/";
  const stored = cookieStore.get(CONSENT_COOKIE)?.value;
  const consent: ConsentChoice | null = stored === "granted" || stored === "denied" ? stored : null;
  return (
    <html lang={SITE.language} className={`${cardo.variable} ${publicSans.variable}`}>
      <body>
        {GA_ID ? (
          // Consent Mode v2 defaults must run before GA loads (research.md R-10).
          <Script id="consent-defaults" strategy="beforeInteractive" nonce={nonce}>
            {consentDefaultsScript()}
          </Script>
        ) : null}
        <SkipLink />
        <Header categories={categories} pathname={pathname} accountSlot={<AccountMenu />} />
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <Footer
          recent={recent}
          cookieSettings={GA_ID ? <CookieSettingsButton /> : null}
          newsletter={
            <NewsletterForm
              source={pathname}
              action={subscribeNewsletterAction}
              layout="stack"
              instance="footer"
              anchorId="subscribe"
              heading="Join our newsletter"
              description="Get Towncrier's top stories in your inbox every weekday."
            />
          }
        />
        {GA_ID ? (
          <>
            <LazyConsentBanner initialChoice={consent} />
            <GoogleAnalytics gaId={GA_ID} nonce={nonce} />
            <LazyWebVitals />
          </>
        ) : null}
      </body>
    </html>
  );
}
