/** Dates are stored in UTC and spelled out at render: "July 2, 2026" (constitution §7.4). */
const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

export function formatLongDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return LONG_DATE.format(date);
}

export function toIsoString(value: Date | string): string {
  return (typeof value === "string" ? new Date(value) : value).toISOString();
}

/** The UTC calendar day ("YYYY-MM-DD") used for view de-duplication (§8.4). */
export function utcDay(value: Date = new Date()): string {
  return value.toISOString().slice(0, 10);
}
