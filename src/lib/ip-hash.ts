import "server-only";
import { createHmac } from "node:crypto";

/**
 * Raw IPs are never stored (constitution Principle VI). The client IP is read ONLY from the
 * trusted proxy header (§11.4) and reduced to HMAC-SHA256(ip, IP_HASH_SECRET).
 */
export function clientIpFrom(
  headers: Headers,
  trustedHeader: string,
  hopsFromRight = 0,
): string | null {
  const raw = headers.get(trustedHeader);
  if (!raw) return null;
  const chain = raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  // 0: a proxy that sets the header itself (e.g. x-real-ip); the left-most entry is the client.
  // N ≥ 1: an appended chain (x-forwarded-for behind a CDN); clients can forge the left side, so
  // take the entry the Nth trusted proxy from the right appended (TRUSTED_PROXY_HOPS).
  const ip = hopsFromRight > 0 ? chain[chain.length - hopsFromRight] : chain[0];
  return ip ?? null;
}

export function hashIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex");
}

/** Hash of the client IP, or of "unknown" when the proxy header is absent (still rate-limited). */
export function ipHashFrom(
  headers: Headers,
  trustedHeader: string,
  secret: string,
  hopsFromRight = 0,
): string {
  return hashIp(clientIpFrom(headers, trustedHeader, hopsFromRight) ?? "unknown", secret);
}
