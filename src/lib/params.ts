import { z } from "zod";
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "./slug";

/** Route-param schemas (data-model.md § Validation schemas). Invalid values → notFound(). */
export const slugParam = z.string().max(SLUG_MAX_LENGTH).regex(SLUG_PATTERN);

export const MAX_PAGE = 10_000;

/** `?page=` must be a plain positive integer; absent means page 1. */
export const pageParam = z
  .union([z.string(), z.undefined()])
  .transform((v, ctx) => {
    if (v === undefined) return 1;
    if (!/^\d{1,5}$/.test(v)) {
      ctx.addIssue({ code: "custom", message: "invalid page" });
      return z.NEVER;
    }
    return Number(v);
  })
  .pipe(z.number().int().min(1).max(MAX_PAGE));

/** First value of a search param that may be repeated. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
