import "server-only";

import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { db, schema } from "@/lib/db";

import { randomToken, sha256 } from "./crypto";
import { TEST_SESSION_TOKEN, TEST_USER, testAccountEnabled } from "./test-account";

const { sessions, users } = schema;

const SESSION_DAYS = 30;

// `__Host-` binds the cookie to this exact origin over HTTPS. Plain HTTP on localhost can't set it, so dev
// uses a plain name.
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-obsidura_session" : "obsidura_session";

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  emailVerifiedAt: Date | null;
};

/** Starts a session for the user and sets the cookie. Only the token's hash is stored. */
export async function createSession(userId: string, userAgent?: string | null): Promise<void> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db()
    .insert(sessions)
    .values({ tokenHash: sha256(token), userId, expiresAt, userAgent: userAgent?.slice(0, 300) ?? null });

  await setSessionCookie(token, expiresAt);
}

async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Development only: signs in the dummy test account without the database (see ./test-account). */
export async function createTestSession(): Promise<void> {
  if (!testAccountEnabled()) throw new Error("The test account is disabled in production");
  await setSessionCookie(TEST_SESSION_TOKEN, new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000));
}

/** The signed-in user, or null. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  if (token === TEST_SESSION_TOKEN) return testAccountEnabled() ? TEST_USER : null;

  try {
    const [row] = await db()
      .select({ id: users.id, email: users.email, name: users.name, emailVerifiedAt: users.emailVerifiedAt })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
      .limit(1);
    return row ?? null;
  } catch (err) {
    // Database unreachable: treat as signed out rather than breaking every page that asks.
    console.error("Session lookup failed:", err);
    return null;
  }
});

/**
 * For pages and Server Actions that need a signed-in, verified user. Every Server Action must call this
 * itself: the proxy only does an optimistic cookie check and doesn't cover actions.
 */
export async function requireUser(next = "/account"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || !user.emailVerifiedAt) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token && token !== TEST_SESSION_TOKEN) await db().delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  store.delete(SESSION_COOKIE);
}

/** After a password change: sign the user out everywhere. */
export async function destroyAllSessions(userId: string): Promise<void> {
  await db().delete(sessions).where(eq(sessions.userId, userId));
}
