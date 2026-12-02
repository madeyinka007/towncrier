"use client"; // next/dynamic with ssr:false must be called from a Client Component.

import dynamic from "next/dynamic";

/**
 * The consent banner needs JavaScript to record a choice, so it loads after hydration and stays
 * out of first-load JS (constitution §10.3). It is fixed-position, so it causes no layout shift.
 */
export const LazyConsentBanner = dynamic(
  () => import("./ConsentBanner").then((m) => m.ConsentBanner),
  { ssr: false },
);
