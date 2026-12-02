import "server-only";
import { integer, pgTable, primaryKey, timestamp, varchar } from "drizzle-orm/pg-core";

/** Fixed-window rate-limit counters (data-model.md § rate_limits, constitution §11.4). */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: varchar("key", { length: 200 }).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);
