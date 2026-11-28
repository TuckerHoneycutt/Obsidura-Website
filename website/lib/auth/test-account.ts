import "server-only";

import type { SessionUser } from "./session";

/**
 * A dummy account for trying the portal locally, where there's no database or Stripe webhook:
 * test_user@obsidura.com / obsidura signs in without touching the database and lands on /account with
 * mock data (app/account/preview-data.ts). Development only; `next build` sets NODE_ENV=production, so it
 * can never sign anyone in on Netlify.
 */
export const TEST_ACCOUNT_EMAIL = "test_user@obsidura.com";
const TEST_ACCOUNT_PASSWORD = "obsidura";

/** Cookie value standing in for a real session token. Never a valid hash input for a real session. */
export const TEST_SESSION_TOKEN = "dev-test-account";

export function testAccountEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

export function isTestLogin(email: string, password: string): boolean {
  return testAccountEnabled() && email === TEST_ACCOUNT_EMAIL && password === TEST_ACCOUNT_PASSWORD;
}

export const TEST_USER: SessionUser = {
  id: "test-user",
  email: TEST_ACCOUNT_EMAIL,
  name: "Test User",
  emailVerifiedAt: new Date("2026-11-01T00:00:00Z"),
};

export function isTestUser(user: { id: string }): boolean {
  return testAccountEnabled() && user.id === TEST_USER.id;
}
