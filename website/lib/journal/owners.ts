import "server-only";

import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { isTestUser } from "@/lib/auth/test-account";
import { normalizeEmail } from "@/lib/db/email";

import { getAuthor, type Author } from "./authors";

/**
 * Who may write as which author: the JOURNAL_AUTHORS setting, e.g.
 *   JOURNAL_AUTHORS="jarrett-ceo=jarrett@obsidura.com,jarrett-cto=other@obsidura.com,tucker=tucker@obsidura.com"
 * Kept out of the code so owner emails aren't published in the repo.
 */
function ownerMap(): Map<string, Author> {
  const map = new Map<string, Author>();
  for (const pair of (process.env.JOURNAL_AUTHORS ?? "").split(",")) {
    const [slug, email] = pair.split("=").map((s) => s?.trim());
    const author = slug ? getAuthor(slug) : undefined;
    if (author && email) map.set(normalizeEmail(email), author);
  }
  return map;
}

/** The author a signed-in, verified user writes as, or null for everyone else (read-only). */
export function authorFor(user: SessionUser | null): Author | null {
  if (!user?.emailVerifiedAt) return null;
  // Development only: the dummy test account writes as Tucker, so the editor can be tried locally.
  if (isTestUser(user)) return getAuthor("tucker") ?? null;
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
