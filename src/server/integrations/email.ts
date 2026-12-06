import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "@/config/env";
import { SITE } from "@/config/site";
import { logger } from "@/lib/logger";

/**
 * The only module that sends email (constitution §4.6, research.md R-27): the sign-in link, and
 * nothing else. Transports:
 *  - postmark: Postmark's HTTP API via fetch, 10 s timeout, transactional stream, tracking off
 *  - outbox:   JSON files in .data/outbox/ for local development and E2E (refused in production)
 *  - log:      logs that a link was sent, never the link itself (refused in production)
 */
export interface SignInEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export const OUTBOX_DIR = join(process.cwd(), ".data", "outbox");
const POSTMARK_URL = "https://api.postmarkapp.com/email";
const TIMEOUT_MS = 10_000;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildSignInEmail(to: string, url: string): SignInEmail {
  const subject = `Your ${SITE.name} sign-in link`;
  const text = [
    `Sign in to ${SITE.name}:`,
    url,
    "",
    "This link works once and expires in 15 minutes.",
    "If you didn't ask for this, you can ignore this email.",
  ].join("\n");
  const html = `<p>Sign in to ${escapeHtml(SITE.name)}:</p><p><a href="${escapeHtml(url)}">Sign in</a></p><p>This link works once and expires in 15 minutes.</p><p>If you didn't ask for this, you can ignore this email.</p>`;
  return { to, subject, text, html };
}

export async function sendSignInEmail(to: string, url: string): Promise<void> {
  const message = buildSignInEmail(to, url);
  switch (env.EMAIL_TRANSPORT) {
    case "postmark":
      return sendWithPostmark(message);
    case "outbox":
      await mkdir(OUTBOX_DIR, { recursive: true });
      await writeFile(
        join(OUTBOX_DIR, `${Date.now()}-${crypto.randomUUID()}.json`),
        JSON.stringify({ ...message, sentAt: new Date().toISOString() }, null, 2),
      );
      return;
    default:
      logger.info("Sign-in email sent (log transport)", { transport: "log" });
  }
}

async function sendWithPostmark(message: SignInEmail): Promise<void> {
  const response = await fetch(POSTMARK_URL, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "x-postmark-server-token": env.POSTMARK_SERVER_TOKEN ?? "",
    },
    body: JSON.stringify({
      From: env.EMAIL_FROM,
      To: message.to,
      Subject: message.subject,
      TextBody: message.text,
      HtmlBody: message.html,
      MessageStream: "outbound",
      TrackOpens: false,
      TrackLinks: "None",
    }),
  });
  if (!response.ok) {
    throw new Error(`Postmark responded ${response.status}`);
  }
}
