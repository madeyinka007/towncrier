/**
 * Post-sign-in redirects accept only same-origin relative paths (constitution §11.3, research.md
 * R-25). Anything else, including protocol-relative and backslash tricks, falls back to "/".
 */
export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 500) return fallback;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  for (const candidate of [raw, decoded]) {
    if (!candidate.startsWith("/")) return fallback;
    if (candidate.startsWith("//") || candidate.startsWith("/\\")) return fallback;
    if (/[\u0000-\u001f\\]/.test(candidate)) return fallback;
    if (/^\/[a-z][a-z0-9+.-]*:/i.test(candidate)) return fallback;
  }
  try {
    // A relative path resolved against a dummy origin must stay on that origin.
    const url = new URL(raw, "https://towncrier.invalid");
    if (url.origin !== "https://towncrier.invalid") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
