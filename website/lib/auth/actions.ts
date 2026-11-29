"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { normalizeEmail } from "@/lib/db/email";
import { verifyTurnstile } from "@/lib/turnstile";

import { randomToken } from "./crypto";
import { clearAttempts, isLimited, limits, recordAttempt } from "./rate-limit";
import {
  completePasswordReset,
  logIn,
  requestPasswordReset,
  resendVerification,
  signUp,
  verifyEmail,
} from "./service";
import { createSession, createTestSession, destroySession } from "./session";
import { isTestLogin } from "./test-account";

/** What every auth form's `useActionState` holds. */
export type AuthFormState = {
  error?: string;
  field?: string;
  notice?: string;
  // Set when the form should switch to its code-entry step.
  step?: "verify" | "reset";
  email?: string;
  next?: string;
};

const SLOW_DOWN = "Too many attempts. Please wait a few minutes and try again.";

function field(form: FormData, name: string, max = 500): string {
  const value = form.get(name);
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Only same-site paths, so `?next=` can't send anyone off-site. */
function safeNext(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/account";
}

async function requestMeta() {
  const h = await headers();
  const ip =
    h.get("cf-connecting-ip") ??
    h.get("x-nf-client-connection-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return { ip, userAgent: h.get("user-agent") };
}

// Binds a pending signup's code to the browser that started it (see email_codes.browser_hash).
const SIGNUP_COOKIE = process.env.NODE_ENV === "production" ? "__Host-obsidura_signup" : "obsidura_signup";

async function signupNonce(create: boolean): Promise<string | null> {
  const store = await cookies();
  const existing = store.get(SIGNUP_COOKIE)?.value;
  if (existing && existing.length <= 100) return existing;
  if (!create) return null;
  const nonce = randomToken();
  store.set(SIGNUP_COOKIE, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
  });
  return nonce;
}

/** Turnstile failures block; Cloudflare being unreachable doesn't (rate limits still apply). */
async function humanCheck(form: FormData, action: string, ip: string): Promise<boolean> {
  const result = await verifyTurnstile(field(form, "turnstileToken", 2048), process.env.TURNSTILE_SECRET_KEY, ip, action);
  return result !== "failed";
}

// -------------------------------------------------------------------------------------------------------------

export async function signUpAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const next = safeNext(field(form, "next"));
  const { ip } = await requestMeta();
  const email = normalizeEmail(field(form, "email", 254));

  // loginEmail too: for an email that's already on a deployment, signup checks the password against it, so
  // wrong guesses here count the same as wrong guesses at login.
  if (
    (await isLimited(limits.signupIp(ip))) ||
    (await isLimited(limits.codeEmail(email))) ||
    (await isLimited(limits.loginEmail(email)))
  ) {
    return { error: SLOW_DOWN, next };
  }
  if (!(await humanCheck(form, "signup", ip))) {
    return { error: "We couldn't verify you're human. Please try again.", next };
  }

  await recordAttempt(limits.signupIp(ip).bucket);
  const result = await signUp({
    email,
    password: field(form, "password", 200),
    name: field(form, "name", 100),
    company: field(form, "company", 150),
    browserNonce: (await signupNonce(true))!,
  });
  if (!result.ok) {
    if (result.field === "password") await recordAttempt(limits.loginEmail(email).bucket);
    return { error: result.error, field: result.field, next };
  }
  if ("step" in result) {
    await recordAttempt(limits.codeEmail(email).bucket);
    return { step: "verify", email: result.email, next };
  }
  return { next };
}

export async function verifyEmailAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const next = safeNext(field(form, "next"));
  const email = normalizeEmail(field(form, "email", 254));
  const { userAgent } = await requestMeta();

  const result = await verifyEmail(email, field(form, "code", 20), await signupNonce(false));
  if (!result.ok) return { error: result.error, field: result.field, step: "verify", email, next };
  if ("userId" in result) {
    (await cookies()).delete(SIGNUP_COOKIE);
    await createSession(result.userId, userAgent);
    redirect(next);
  }
  return { step: "verify", email, next };
}

export async function resendCodeAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const next = safeNext(field(form, "next"));
  const email = normalizeEmail(field(form, "email", 254));
  if (await isLimited(limits.codeEmail(email))) return { error: SLOW_DOWN, step: "verify", email, next };
  await recordAttempt(limits.codeEmail(email).bucket);
  await resendVerification(email, await signupNonce(false));
  return { notice: "We sent a new code.", step: "verify", email, next };
}

export async function logInAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const next = safeNext(field(form, "next"));
  const { ip, userAgent } = await requestMeta();
  const email = normalizeEmail(field(form, "email", 254));

  // Development only: the dummy test account skips the database entirely (lib/auth/test-account.ts).
  if (isTestLogin(email, field(form, "password", 200))) {
    await createTestSession();
    redirect(next);
  }

  const byEmail = limits.loginEmail(email);
  const byIp = limits.loginIp(ip);

  if ((await isLimited(byEmail)) || (await isLimited(byIp))) return { error: SLOW_DOWN, email, next };

  const result = await logIn(email, field(form, "password", 200));
  if (!result.ok) {
    await Promise.all([recordAttempt(byEmail.bucket), recordAttempt(byIp.bucket)]);
    return { error: result.error, email, next };
  }
  await clearAttempts(byEmail.bucket);
  if ("step" in result) return { step: "verify", email: result.email, next };

  await createSession(result.userId, userAgent);
  redirect(next);
}

export async function logOutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function requestResetAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const { ip } = await requestMeta();
  const email = normalizeEmail(field(form, "email", 254));

  if ((await isLimited(limits.resetIp(ip))) || (await isLimited(limits.codeEmail(email)))) {
    return { error: SLOW_DOWN, email };
  }
  if (!(await humanCheck(form, "reset", ip))) {
    return { error: "We couldn't verify you're human. Please try again.", email };
  }
  await Promise.all([recordAttempt(limits.resetIp(ip).bucket), recordAttempt(limits.codeEmail(email).bucket)]);
  await requestPasswordReset(email);
  return {
    step: "reset",
    email,
    notice: "If an account exists for that email, we've emailed you a reset code (or, if it shares a password with your deployment, how to change it there).",
  };
}

export async function completeResetAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const { ip, userAgent } = await requestMeta();
  const email = normalizeEmail(field(form, "email", 254));
  if (await isLimited(limits.resetIp(ip))) return { error: SLOW_DOWN, step: "reset", email };

  const result = await completePasswordReset({
    email,
    code: field(form, "code", 20),
    password: field(form, "password", 200),
  });
  if (!result.ok) {
    await recordAttempt(limits.resetIp(ip).bucket);
    return { error: result.error, field: result.field, step: "reset", email };
  }
  if ("userId" in result) {
    await createSession(result.userId, userAgent);
    redirect(safeNext(field(form, "next")));
  }
  return { step: "reset", email };
}
