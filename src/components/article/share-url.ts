/** Canonical URL tagged as social traffic (constitution §8.2). Shared by server and client. */
export function shareUrl(canonical: string, source: string): string {
  const url = new URL(canonical);
  url.searchParams.set("utm_source", source);
  url.searchParams.set("utm_medium", "social");
  return url.toString();
}
