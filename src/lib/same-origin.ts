/**
 * True when `origin` (an Origin header value) is exactly the site's origin: scheme, host and port.
 * A missing or malformed header is never same-origin (feature 003 research.md R-04).
 */
export function isSameOrigin(origin: string | null, siteUrl: string): boolean {
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}
