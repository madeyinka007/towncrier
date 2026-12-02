"use client"; // Needs state and keyboard handling for the drawer: open/close, focus trap, Escape (§5.6).

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { SvgGlyph } from "@/components/ui/icons/SvgGlyph";
import { bars } from "@/components/ui/icons/glyphs";
import dynamic from "next/dynamic";

// The drawer panel loads on first open, keeping it out of first-load JS (constitution §10.3).
const MobileNavDrawer = dynamic(() => import("./MobileNavDrawer").then((m) => m.MobileNavDrawer), {
  ssr: false,
});

interface NavItem {
  id: string;
  name: string;
  slug: string;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])';

export function MobileNav({ categories }: { categories: NavItem[] }) {
  // The drawer is open for the path it was opened on, so navigating closes it with no effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const pathname = usePathname();
  const open = openOn !== null && openOn === pathname;

  const close = useCallback(() => {
    setOpenOn(null);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      // Read the ref at event time: the drawer panel is loaded lazily.
      const panel = panelRef.current;
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex size-touch cursor-pointer items-center justify-center border-0 bg-transparent text-heading"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpenOn(pathname)}
      >
        <SvgGlyph glyph={bars} label="Open menu" />
      </button>
      {open ? (
        <MobileNavDrawer
          categories={categories}
          titleId={titleId}
          panelRef={panelRef}
          onClose={close}
        />
      ) : null}
    </>
  );
}
