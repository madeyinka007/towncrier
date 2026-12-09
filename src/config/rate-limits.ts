/** Every public write/read limit in one place (research.md R-06, constitution §8, §11.4). */
export const RATE_LIMITS = {
  like: { limit: 30, windowSeconds: 60 },
  comment: { limit: 3, windowSeconds: 10 * 60 },
  comment_daily: { limit: 20, windowSeconds: 24 * 60 * 60 },
  newsletter: { limit: 5, windowSeconds: 60 * 60 },
  search: { limit: 30, windowSeconds: 60 },
  view: { limit: 120, windowSeconds: 60 * 60 },
  // Feature 002 (data-model.md "Rate-limit actions")
  tip: { limit: 3, windowSeconds: 60 * 60 },
  sign_in_ip: { limit: 5, windowSeconds: 60 * 60 },
  sign_in_email: { limit: 3, windowSeconds: 60 * 60 },
  account_write: { limit: 60, windowSeconds: 60 },
  load_more: { limit: 60, windowSeconds: 60 },
  // Feature 003 (contracts/config.md): the open /manage route, keyed by ip_hash.
  manage_write: { limit: 60, windowSeconds: 60 },
  manage_upload: { limit: 20, windowSeconds: 60 * 60 },
} as const;

export type RateLimitAction = keyof typeof RATE_LIMITS;
