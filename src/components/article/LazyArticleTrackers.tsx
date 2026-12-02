"use client"; // next/dynamic with ssr:false must be called from a Client Component.

import dynamic from "next/dynamic";

/**
 * The view beacon and 75%-read tracker render nothing and only start observing after
 * hydration, so they load lazily and stay out of first-load JS (constitution §10.3).
 */
export const LazyViewBeacon = dynamic(() => import("./ViewBeacon").then((m) => m.ViewBeacon), {
  ssr: false,
});
export const LazyReadDepthTracker = dynamic(
  () => import("./ReadDepthTracker").then((m) => m.ReadDepthTracker),
  {
    ssr: false,
  },
);
