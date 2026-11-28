import "server-only";

import { and, desc, eq, gt, isNull } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { sendEmail } from "@/lib/email";

import { safeEqual, sha256, sixDigitCode } from "./crypto";

const { emailCodes } = schema;

const CODE_TTL_MS = 10 * 60_000;
// A code can be re-sent (with the same pending signup) for this long after the first one.
const RESEND_WINDOW_MS = 60 * 60_000;
const MAX_ATTEMPTS = 5;

type Purpose = (typeof schema.emailCodePurpose.enumValues)[number];

export type SignupPayload = {
  passwordHash: string;
  passwordSource: "local" | "deployment";
  name: string;
  company: string;
};

const SUBJECT: Record<Purpose, string> = {
  verify_email: "Your Obsidura verification code",
  reset_password: "Your Obsidura password reset code",
};

const INTRO: Record<Purpose, string> = {
  verify_email: "Use this code to verify your email for your Obsidura account:",
  reset_password: "Use this code to reset your Obsidura account password:",
};

/** Matches the row's browser binding: a specific browser, or unbound (reset codes). */
const boundTo = (browserNonce: string | null) =>
  browserNonce ? eq(emailCodes.browserHash, sha256(browserNonce)) : isNull(emailCodes.browserHash);

/**
 * Issues a fresh code and emails it. It replaces only the outstanding code from the same browser, so someone
 * else requesting a code for this email can't cancel or take over this one.
 */
export async function issueCode(
  email: string,
  purpose: Purpose,
  opts: { browserNonce?: string | null; payload?: SignupPayload | null } = {},
): Promise<boolean> {
  const browserNonce = opts.browserNonce ?? null;
  const code = sixDigitCode();
  const now = new Date();

  await db()
    .update(emailCodes)
    .set({ consumedAt: now, payload: null })
    .where(
      and(
        eq(emailCodes.email, email),
        eq(emailCodes.purpose, purpose),
        isNull(emailCodes.consumedAt),
        boundTo(browserNonce),
      ),
    );
  await db()
    .insert(emailCodes)
    .values({
      email,
      purpose,
      codeHash: sha256(code),
      browserHash: browserNonce ? sha256(browserNonce) : null,
      payload: opts.payload ?? null,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
    });

  return sendEmail({
    to: email,
    subject: SUBJECT[purpose],
    text: [
      INTRO[purpose],
      "",
      `    ${code}`,
      "",
      "It expires in 10 minutes. If you didn't ask for this, you can ignore this email.",
      "",
      "Obsidura",
    ].join("\n"),
  });
}

/**
 * Checks a code from this browser. A correct code is consumed and its payload returned (`{}` when it has none);
 * a wrong one counts against it, and five wrong guesses end it. Returns null on failure.
 */
export async function consumeCode(
  email: string,
  purpose: Purpose,
  code: string,
  browserNonce: string | null = null,
): Promise<SignupPayload | Record<string, never> | null> {
  if (!/^\d{6}$/.test(code)) return null;
  if (purpose === "verify_email" && !browserNonce) return null;

  const [row] = await db()
    .select()
    .from(emailCodes)
    .where(
      and(
        eq(emailCodes.email, email),
        eq(emailCodes.purpose, purpose),
        isNull(emailCodes.consumedAt),
        gt(emailCodes.expiresAt, new Date()),
        boundTo(browserNonce),
      ),
    )
    .orderBy(desc(emailCodes.createdAt))
    .limit(1);
  if (!row || row.attempts >= MAX_ATTEMPTS) return null;

  if (!safeEqual(sha256(code), row.codeHash)) {
    await db()
      .update(emailCodes)
      .set({ attempts: row.attempts + 1 })
      .where(eq(emailCodes.id, row.id));
    return null;
  }

  // Conditional on still being unconsumed, so two simultaneous submits can't both succeed.
  const used = await db()
    .update(emailCodes)
    .set({ consumedAt: new Date(), payload: null })
    .where(and(eq(emailCodes.id, row.id), isNull(emailCodes.consumedAt)))
    .returning({ id: emailCodes.id });
  if (used.length !== 1) return null;
  return (row.payload as SignupPayload | null) ?? {};
}

/** The pending signup this browser started for this email, if it's recent enough to re-send. */
export async function pendingSignup(email: string, browserNonce: string): Promise<SignupPayload | null> {
  const [row] = await db()
    .select({ payload: emailCodes.payload })
    .from(emailCodes)
    .where(
      and(
        eq(emailCodes.email, email),
        eq(emailCodes.purpose, "verify_email"),
        isNull(emailCodes.consumedAt),
        gt(emailCodes.createdAt, new Date(Date.now() - RESEND_WINDOW_MS)),
        boundTo(browserNonce),
      ),
    )
    .orderBy(desc(emailCodes.createdAt))
    .limit(1);
  return (row?.payload as SignupPayload | null) ?? null;
}
