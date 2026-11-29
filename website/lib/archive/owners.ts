import "server-only";

import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { isTestUser } from "@/lib/auth/test-account";
import { normalizeEmail } from "@/lib/db/email";

import { AUTHORS, getAuthor, type Author } from "./authors";

/**
 * Who may write as which author: each author's own emails (authors.ts), plus any added with the optional
 * ARCHIVE_AUTHORS setting, e.g. ARCHIVE_AUTHORS="jarrett=another@obsidura.com".
 */
function ownerMap(): Map<string, Author> {
  const map = new Map<string, Author>();
  for (const author of AUTHORS) for (const email of author.emails) map.set(normalizeEmail(email), author);
  for (const pair of (process.env.ARCHIVE_AUTHORS ?? "").split(",")) {
    const [slug, email] = pair.split("=").map((s) => s?.trim());
    const author = getAuthor(slug);
    if (author && email) map.set(normalizeEmail(email), author);
  }
  return map;
}

/** The author a signed-in, verified user writes as, or null for everyone else (read-only). */
export function authorFor(user: SessionUser | null): Author | null {
  if (!user?.emailVerifiedAt) return null;
  // Development only (the test account can't sign in on Netlify): it writes as Jarrett, so the editor can be tried.
  if (isTestUser(user)) return getAuthor("jarrett") ?? null;
  return ownerMap().get(normalizeEmail(user.email)) ?? null;
}

/** The signed-in viewer's author, if any. Never throws: a failed session lookup means read-only. */
export async function currentAuthor(): Promise<Author | null> {
  try {
    return authorFor(await getSessionUser());
  } catch {
    return null;
  }
}
