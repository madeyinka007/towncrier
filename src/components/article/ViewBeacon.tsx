"use client"; // Watches visibility and time on page, then reports one view via sendBeacon (§8.4).

import { useEffect } from "react";

const VISIBLE_MS = 5_000;

/**
 * Sends `POST /api/views` once the article has been visible for 5 seconds in total
 * (research.md R-08). Server rendering never counts views.
 */
export function ViewBeacon({ postId, targetId }: { postId: string; targetId: string }) {
  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    let visibleSince: number | null = null;
    let accumulated = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;
    let inView = false;

    const send = () => {
      if (sent) return;
      sent = true;
      const body = JSON.stringify({ postId });
      if (typeof navigator.sendBeacon === "function") navigator.sendBeacon("/api/views", body);
      else
        void fetch("/api/views", {
          method: "POST",
          body,
          keepalive: true,
          credentials: "same-origin",
        });
      cleanup();
    };
    const pause = () => {
      if (visibleSince !== null) accumulated += Date.now() - visibleSince;
      visibleSince = null;
      if (timer) clearTimeout(timer);
      timer = null;
    };
    const resume = () => {
      if (sent || visibleSince !== null || !inView || document.visibilityState !== "visible")
        return;
      visibleSince = Date.now();
      timer = setTimeout(send, Math.max(0, VISIBLE_MS - accumulated));
    };
    const onVisibility = () => (document.visibilityState === "visible" ? resume() : pause());
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            inView = entries.some((e) => e.isIntersecting);
            if (inView) resume();
            else pause();
          });
    function cleanup() {
      pause();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    }

    document.addEventListener("visibilitychange", onVisibility);
    if (observer) observer.observe(target);
    else {
      inView = true;
      resume();
    }
    return cleanup;
  }, [postId, targetId]);
  return null;
}
