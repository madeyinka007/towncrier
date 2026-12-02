"use client"; // Observes scroll position in the browser to report 75% read depth.

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Fires `article_read_75` once when 75% of the article body has scrolled into view. */
export function ReadDepthTracker({ slug, targetId }: { slug: string; targetId: string }) {
  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target || typeof IntersectionObserver === "undefined") return;
    const marker = document.createElement("span");
    marker.setAttribute("aria-hidden", "true");
    marker.style.position = "absolute";
    marker.style.top = "75%";
    const previousPosition = target.style.position;
    if (!previousPosition) target.style.position = "relative";
    target.appendChild(marker);
    let fired = false;
    const observer = new IntersectionObserver((entries) => {
      if (fired || !entries.some((e) => e.isIntersecting)) return;
      fired = true;
      track("article_read_75", { post_slug: slug });
      observer.disconnect();
    });
    observer.observe(marker);
    return () => {
      observer.disconnect();
      marker.remove();
      target.style.position = previousPosition;
    };
  }, [slug, targetId]);
  return null;
}
