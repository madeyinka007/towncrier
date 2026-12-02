/**
 * Anonymous visitor identity (constitution Principle VI): a random UUIDv4 in the first-party
 * `tc_vid` cookie, never linked to personal data. The proxy sets it and forwards it as a request
 * header so the very first render and beacon already have it.
 */
export const VISITOR_COOKIE = "tc_vid";
export const VISITOR_HEADER = "x-tc-vid";
export const VISITOR_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidVisitorId(value: string | undefined | null): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

interface CookieReader {
  get(name: string): { value: string } | undefined;
}

/** Reads the visitor id from the cookie, falling back to the proxy's forwarded header. */
export function readVisitorId(cookies: CookieReader, headers: Headers): string | null {
  const fromCookie = cookies.get(VISITOR_COOKIE)?.value;
  if (isValidVisitorId(fromCookie)) return fromCookie.toLowerCase();
  const fromHeader = headers.get(VISITOR_HEADER);
  if (isValidVisitorId(fromHeader)) return fromHeader.toLowerCase();
  return null;
}
