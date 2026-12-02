"use client"; // next/dynamic with ssr:false must be called from a Client Component.

import dynamic from "next/dynamic";

/**
 * Web Vitals reporting (constitution §10.3) loaded after hydration so the web-vitals library is
 * not part of first-load JS (§10.3 budget). It only reports when analytics consent is granted.
 */
export const LazyWebVitals = dynamic(() => import("./WebVitals").then((m) => m.WebVitals), {
  ssr: false,
});
