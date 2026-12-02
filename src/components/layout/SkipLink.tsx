/** First focusable element on every page (constitution §5.7). */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="type-button sr-only z-50 bg-accent px-20 text-on-accent focus:not-sr-only focus:fixed focus:top-8 focus:left-8"
    >
      Skip to content
    </a>
  );
}
