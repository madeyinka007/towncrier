"use client"; // The search runs on the server; this reports the term to GA4 from the browser.

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Fires `search` once per term the server actually searched for. */
export function SearchTracker({ term }: { term: string | undefined }) {
  useEffect(() => {
    if (term) track("search", { search_term: term });
  }, [term]);
  return null;
}
