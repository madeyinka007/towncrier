import "server-only";
import { createHmac } from "node:crypto";

/**
 * Raw IPs are never stored (constitution Principle VI). The client IP is read ONLY from the
 * trusted proxy header (§11.4) and reduced to HMAC-SHA256(ip, IP_HASH_SECRET).
 */
export function clientIpFrom(headers: Headers, trustedHeader: string): string | null {
  const raw = headers.get(trustedHeader);
  if (!raw) return null;
  // A trusted proxy may still append a chain; the left-most entry is the client it saw.
  const first = raw.split(",")[0]?.trim();
  return first ? first : null;
}

export function hashIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex");
}

/** Hash of the client IP, or of "unknown" when the proxy header is absent (still rate-limited). */
export function ipHashFrom(headers: Headers, trustedHeader: string, secret: string): string {
  return hashIp(clientIpFrom(headers, trustedHeader) ?? "unknown", secret);
}
