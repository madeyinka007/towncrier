"use client"; // Clipboard, navigator.share and share-click analytics need the browser.

import { useEffect, useState, type ReactNode } from "react";
import { SvgGlyph } from "@/components/ui/icons/SvgGlyph";
import { link, shareAlt } from "@/components/ui/icons/glyphs";
import { track } from "@/lib/analytics";
import type { ShareMethod } from "@/config/analytics-events";
import { shareUrl } from "./share-url";

interface ShareActionsProps {
  slug: string;
  canonical: string;
  title: string;
  children: ReactNode;
}

/** Copy link + native share, and `article_share` events for the server-rendered links. */
export function ShareActions({ slug, canonical, title, children }: ShareActionsProps) {
  const [status, setStatus] = useState("");
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    // Feature detection must run after hydration so server and client markup match.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time browser capability probe
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const onLinkClick = (event: React.MouseEvent) => {
    const method = (event.target as HTMLElement).closest<HTMLElement>("[data-share]")?.dataset
      .share;
    if (method) track("article_share", { method: method as ShareMethod, post_slug: slug });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(canonical, "copy_link"));
      setStatus("Link copied.");
      track("article_share", { method: "copy_link", post_slug: slug });
    } catch {
      setStatus("Couldn't copy the link. Copy it from the address bar instead.");
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, url: shareUrl(canonical, "native") });
      track("article_share", { method: "native", post_slug: slug });
    } catch {
      // Dismissed by the user: nothing to report.
    }
  };

  const square =
    "inline-flex size-share min-h-touch min-w-touch cursor-pointer items-center justify-center border-0 bg-surface-hover text-body transition-shadow duration-base hover:shadow-press";

  return (
    <>
      <div className="contents" onClickCapture={onLinkClick}>
        {children}
      </div>
      <button type="button" onClick={copy} className={square}>
        <SvgGlyph glyph={link} label="Copy link" />
      </button>
      {canNativeShare ? (
        <button type="button" onClick={nativeShare} className={square}>
          <SvgGlyph glyph={shareAlt} label="More sharing options" />
        </button>
      ) : null}
      <span role="status" aria-live="polite" className="type-small text-heading">
        {status}
      </span>
    </>
  );
}
