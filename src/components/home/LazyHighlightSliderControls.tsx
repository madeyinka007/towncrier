"use client"; // next/dynamic with ssr:false must be called from a Client Component.

import dynamic from "next/dynamic";

/** The Highlights controls only enhance working links, so they load lazily (§10.3). */
export const LazyHighlightSliderControls = dynamic(
  () => import("./HighlightSliderControls").then((m) => m.HighlightSliderControls),
  { ssr: false },
);
