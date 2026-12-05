"use client"; // Enhances the no-JS anchor links: smooth stepping, arrow keys, swipe and announcements.

import { useEffect, useRef, useState } from "react";

/**
 * Progressive enhancement for HighlightSlider (FR-008, research.md R-30). Without it the slider
 * still works through anchor links; with it, Previous/Next step relative to the visible slide,
 * the track responds to arrow keys and swipes (native scroll-snap), and changes are announced.
 */
export function HighlightSliderControls({ count }: { count: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>("[data-highlights]");
    const track = root?.querySelector<HTMLElement>("[data-highlights-track]");
    if (!root || !track) return;
    let current = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const go = (target: number) => {
      current = (target + count) % count;
      track.scrollTo({ left: current * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
      setIndex(current);
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#highlight-"]');
      if (!link || !root.contains(link)) return;
      event.preventDefault();
      const dir = link.dataset.dir;
      if (dir === "prev") go(current - 1);
      else if (dir === "next") go(current + 1);
      else go(Number(link.getAttribute("href")?.slice("#highlight-".length)) - 1);
    };
    const onScroll = () => {
      current = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      setIndex(current);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        go(current + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(current - 1);
      }
    };
    root.addEventListener("click", onClick);
    track.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("keydown", onKey);
    track.tabIndex = 0;
    track.setAttribute("aria-label", "Highlights. Use the arrow keys to move between stories.");
    return () => {
      root.removeEventListener("click", onClick);
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("keydown", onKey);
    };
  }, [count]);

  return (
    <span ref={ref} aria-live="polite" className="sr-only">
      {`Highlight ${index + 1} of ${count}`}
    </span>
  );
}
