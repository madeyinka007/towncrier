"use client"; // Rendered only while the mobile menu is open; loaded on demand by MobileNav.

import Link from "next/link";
import { useEffect, type RefObject } from "react";
import { SvgGlyph } from "@/components/ui/icons/SvgGlyph";
import { cross } from "@/components/ui/icons/glyphs";

interface NavItem {
  id: string;
  name: string;
  slug: string;
}

export function MobileNavDrawer({
  categories,
  titleId,
  panelRef,
  onClose,
}: {
  categories: NavItem[];
  titleId: string;
  panelRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  // Move focus into the dialog once it has mounted (constitution §5.6).
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("a[href], button:not([disabled])")?.focus();
  }, [panelRef]);

  return (
    <div className="fixed inset-0 z-40">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 cursor-default border-0 bg-heading/60"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-y-0 left-0 flex w-4/5 flex-col gap-20 overflow-y-auto bg-surface p-24 ease-drawer"
      >
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="type-section-title m-0 text-heading">
            Menu
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-touch cursor-pointer items-center justify-center border-0 bg-transparent text-heading"
          >
            <SvgGlyph glyph={cross} label="Close menu" />
          </button>
        </div>
        <ul className="m-0 flex list-none flex-col p-0">
          <li>
            <Link href="/" className="type-menu block border-b border-border-light text-heading">
              Home
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/category/${category.slug}`}
                className="type-menu block border-b border-border-light text-meta hover:text-heading"
              >
                {category.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/search" className="type-menu block text-meta hover:text-heading">
              Search
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}
