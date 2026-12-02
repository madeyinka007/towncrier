import "server-only";
import { sql } from "drizzle-orm";
import { pgEnum, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

export const subscriberStatus = pgEnum("subscriber_status", ["active", "unsubscribed"]);

/**
 * Newsletter email list (data-model.md § newsletter_subscribers, constitution §8.6). Emails are
 * stored trimmed and lowercased; uniqueness is on lower(email). Collection only — no sending.
 */
export const newsletterSubscribers = pgTable(
  "newsletter_subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 254 }).notNull(),
    status: subscriberStatus("status").notNull().default("active"),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    source: varchar("source", { length: 200 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex("newsletter_subscribers_email_lower_unique").on(sql`lower(${t.email})`)],
);
