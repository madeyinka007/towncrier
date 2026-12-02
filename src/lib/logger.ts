/**
 * Structured JSON-lines logger (constitution §10.4). The single place allowed to write to the
 * console. Never log secrets, full emails, raw IPs or comment bodies; `redact` masks the first two.
 */
type Level = "debug" | "info" | "warn" | "error";

export interface LogFields {
  route?: string;
  requestId?: string;
  durationMs?: number;
  error?: unknown;
  [key: string]: unknown;
}

const EMAIL = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
// Compressed ("2001:db8::1") and full 8-group IPv6; not clock times like "10:30:00".
const IPV6 =
  /(?<![\w:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,7}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?|::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?)(?![\w:])/gi;

export function redact(value: string): string {
  return value.replace(EMAIL, "$1***@$2").replace(IPV4, "[ip]").replace(IPV6, "[ip]");
}

function serializeError(error: unknown): Record<string, unknown> | string {
  if (error instanceof Error) {
    return { name: error.name, message: redact(error.message), stack: error.stack };
  }
  return redact(String(error));
}

function write(level: Level, msg: string, fields: LogFields = {}): void {
  const { error, ...rest } = fields;
  const entry: Record<string, unknown> = {
    level,
    time: new Date().toISOString(),
    msg: redact(msg),
    ...Object.fromEntries(
      Object.entries(rest).map(([k, v]) => [k, typeof v === "string" ? redact(v) : v]),
    ),
  };
  if (error !== undefined) entry.error = serializeError(error);
  const line = JSON.stringify(entry);
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (msg: string, fields?: LogFields) => {
    if (process.env.NODE_ENV !== "production") write("debug", msg, fields);
  },
  info: (msg: string, fields?: LogFields) => write("info", msg, fields),
  warn: (msg: string, fields?: LogFields) => write("warn", msg, fields),
  error: (msg: string, fields?: LogFields) => write("error", msg, fields),
};
