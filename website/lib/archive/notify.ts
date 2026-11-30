import "server-only";

import { eq } from "drizzle-orm";

import { db, schema } from "@/lib/db";

import { getAuthor } from "./authors";
import { ARCHIVE_TIME_ZONE, formatNumber, formatWhen } from "./format";

const ARCHIVE_URL = "https://archive.obsidura.com";
const FROM = "Archive <contact@obsidura.com>";
const BATCH = 100; // Resend's most per batch request

type NewEntry = { number: number; author: string; title: string; publishedAt: Date };

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The "new entry" email, after the archive's own page: ARCHIVE, NEW ENTRY — 005, the title, who and when,
 * Read entry, and Unsubscribe under a rule. Only the title and Read entry are white. Tables and inline styles, since that's all email clients agree on;
 * Georgia stands in for Cormorant, which mail apps don't have.
 */
export function newEntryEmail(entry: NewEntry, unsubscribeUrl: string) {
  const number = formatNumber(entry.number);
  const byline = `${getAuthor(entry.author)?.label ?? "Obsidura"} — ${formatWhen(entry.publishedAt, ARCHIVE_TIME_ZONE, true)}`;
  const entryUrl = `${ARCHIVE_URL}/${number}`;
  // Untitled entries go out as "New entry — 005".
  const subject = entry.title || `New entry — ${number}`;
  const serif = "Georgia, 'Times New Roman', Times, serif";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#000000;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000;">
<tr><td align="center" style="padding:48px 24px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td align="center" style="font-family:${serif};font-size:13px;line-height:1;letter-spacing:8px;color:#999999;padding:0 0 40px 8px;">ARCHIVE</td></tr>
<tr><td align="center" style="font-family:${serif};font-size:13px;line-height:1;letter-spacing:3px;color:#999999;padding:0 0 22px 3px;">NEW ENTRY &mdash; ${number}</td></tr>
${entry.title ? `<tr><td align="center" style="font-family:${serif};font-size:40px;line-height:1.1;color:#FFFFFF;padding:0 0 18px;">${escape(entry.title)}</td></tr>` : ""}
<tr><td align="center" style="font-family:${serif};font-size:18px;line-height:1.4;color:#AAAAAA;padding:0 0 36px;">${escape(byline)}</td></tr>
<tr><td align="center" style="padding:0 0 44px;"><a href="${entryUrl}" style="font-family:${serif};font-size:20px;color:#FFFFFF;text-decoration:underline;text-underline-offset:5px;">Read entry</a></td></tr>
<tr><td style="border-top:1px solid #292929;font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td align="center" style="padding:22px 0 0;"><a href="${unsubscribeUrl}" style="font-family:${serif};font-size:15px;color:#888888;text-decoration:none;">Unsubscribe</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    "ARCHIVE",
    "",
    `NEW ENTRY — ${number}`,
    "",
    ...(entry.title ? [entry.title] : []),
    byline,
    "",
    `Read entry: ${entryUrl}`,
    "",
    "—",
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export const unsubscribeUrl = (token: string) => `${ARCHIVE_URL}/unsubscribe?token=${token}`;
const oneClickUrl = (token: string) => `${ARCHIVE_URL}/api/archive/unsubscribe?token=${token}`;

/**
 * Emails every subscriber about a new entry, each with their own unsubscribe link (and the one-click header
 * Gmail and Apple Mail show as "Unsubscribe"). Never throws: a failed send must not undo a published entry.
 * In development it only logs, unless ARCHIVE_SEND_EMAILS=1, so local testing doesn't email anyone.
 */
export async function notifySubscribers(entry: NewEntry): Promise<void> {
  try {
    const subscribers = await db()
      .select({ email: schema.archiveSubscribers.email, token: schema.archiveSubscribers.token })
      .from(schema.archiveSubscribers);
    if (!subscribers.length) return;

    const apiKey = process.env.RESEND_API_KEY;
    const live = process.env.NODE_ENV === "production" || process.env.ARCHIVE_SEND_EMAILS === "1";
    if (!live || !apiKey) {
      console.info(`[archive] Would email ${subscribers.length} subscriber(s) about ${formatNumber(entry.number)}.`);
      if (live) console.error("RESEND_API_KEY is not set; new-entry emails not sent");
      return;
    }

    for (let i = 0; i < subscribers.length; i += BATCH) {
      const emails = subscribers.slice(i, i + BATCH).map(({ email, token }) => {
        const { subject, html, text } = newEntryEmail(entry, unsubscribeUrl(token));
        return {
          from: FROM,
          to: [email],
          subject,
          html,
          text,
          headers: {
            "List-Unsubscribe": `<${oneClickUrl(token)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        };
      });
      const response = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(emails),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) console.error("Resend batch error:", response.status, await response.text());
    }
  } catch (error) {
    console.error("New-entry emails failed:", error);
  }
}

/** Removes the subscriber with this unsubscribe token, if any. Tokens are 32 hex characters. */
export async function unsubscribe(token: string): Promise<void> {
  if (!/^[a-f0-9]{32}$/.test(token)) return;
  await db().delete(schema.archiveSubscribers).where(eq(schema.archiveSubscribers.token, token));
}
