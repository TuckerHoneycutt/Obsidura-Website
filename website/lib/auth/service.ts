import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { normalizeEmail } from "@/lib/db/email";
import { sendEmail } from "@/lib/email";

import { consumeCode, issueCode, pendingSignup } from "./codes";
import { checkDeploymentPassword } from "./kratos";
import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { destroyAllSessions } from "./session";

const { users, organizations, deployments, deploymentMembers } = schema;

export type AuthResult =
  | { ok: true; userId: string }
  | { ok: true; step: "verify"; email: string }
  | { ok: false; error: string; field?: "email" | "password" | "code" | "name" | "company" };

const EMAIL_RE = /^[^\s@,;<>"()[\]\\]+@[^\s@,;<>"()[\]\\]+\.[^\s@,;<>"()[\]\\]+$/;

export function emailProblem(email: string): string | null {
  return email.length > 254 || !EMAIL_RE.test(email) ? "Enter a valid email." : null;
}

/** Deployments that list this email as a member, live ones first. Only these stored URLs are ever checked. */
async function deploymentsFor(email: string) {
  const rows = await db()
    .select({
      id: deployments.id,
      name: deployments.name,
      siteUrl: deployments.siteUrl,
      status: deployments.status,
      organizationId: deployments.organizationId,
    })
    .from(deploymentMembers)
    .innerJoin(deployments, eq(deployments.id, deploymentMembers.deploymentId))
    .where(
      and(
        eq(deploymentMembers.email, email),
        inArray(deployments.status, ["active", "suspended", "provisioning"]),
      ),
    );
  const rank = { active: 0, provisioning: 1, suspended: 2 } as Record<string, number>;
  return rows.sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
}

async function findUser(email: string) {
  const [user] = await db().select().from(users).where(eq(users.email, email)).limit(1);
  return user;
}

// ---------------------------------------------------------------------------------------------------------------

export async function signUp(input: {
  email: string;
  password: string;
  name: string;
  company: string;
  // The random value in this browser's pending-signup cookie; the code only works with it.
  browserNonce: string;
}): Promise<AuthResult> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim().slice(0, 100);
  const company = input.company.trim().slice(0, 150);

  const emailError = emailProblem(email);
  if (emailError) return { ok: false, error: emailError, field: "email" };
  if (name.length < 2) return { ok: false, error: "Enter your name.", field: "name" };
  if (company.length < 2) return { ok: false, error: "Enter your company name.", field: "company" };
  const pwError = passwordProblem(input.password);
  if (pwError) return { ok: false, error: pwError, field: "password" };

  const existing = await findUser(email);
  if (existing?.emailVerifiedAt) {
    return { ok: false, error: "An account with this email already exists. Log in instead.", field: "email" };
  }

  // Already on an Obsidura deployment: the account must use that same password, proven by the deployment itself.
  let passwordSource: "local" | "deployment" = "local";
  const [deployment] = await deploymentsFor(email);
  if (deployment) {
    const check = await checkDeploymentPassword(deployment.siteUrl, email, input.password);
    if (check === "invalid") {
      return {
        ok: false,
        field: "password",
        error: `This email already signs in to ${deployment.name}. Use the same password you use there.`,
      };
    }
    if (check === "unreachable") {
      return {
        ok: false,
        error: `We couldn't reach ${deployment.name} to confirm your password. Please try again in a few minutes.`,
      };
    }
    passwordSource = "deployment";
  }

  // Nothing is written to the account yet. The details ride on the code, bound to this browser, and only take
  // effect once the code proves the inbox, so a stranger signing up with someone else's email changes nothing.
  const sent = await issueCode(email, "verify_email", {
    browserNonce: input.browserNonce,
    payload: { passwordHash: await hashPassword(input.password), passwordSource, name, company },
  });
  if (!sent) return { ok: false, error: "We couldn't send your verification email. Please try again shortly." };
  return { ok: true, step: "verify", email };
}

/** Proves the inbox, then creates the account from the pending signup and attaches its deployments. */
export async function verifyEmail(rawEmail: string, code: string, browserNonce: string | null): Promise<AuthResult> {
  const email = normalizeEmail(rawEmail);
  const payload = await consumeCode(email, "verify_email", code.trim(), browserNonce);
  if (!payload || !("passwordHash" in payload)) {
    return { ok: false, error: "That code is incorrect or has expired.", field: "code" };
  }

  const existing = await findUser(email);
  if (existing?.emailVerifiedAt) {
    return { ok: false, error: "An account with this email already exists. Log in instead.", field: "email" };
  }

  const values = {
    name: payload.name,
    passwordHash: payload.passwordHash,
    passwordSource: payload.passwordSource,
    emailVerifiedAt: new Date(),
  };
  const [user] = await db()
    .insert(users)
    .values({ email, ...values })
    .onConflictDoUpdate({ target: users.email, set: values, setWhere: isNull(users.emailVerifiedAt) })
    .returning({ id: users.id });
  if (!user) return { ok: false, error: "An account with this email already exists. Log in instead.", field: "email" };

  let [org] = await db()
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.ownerUserId, user.id))
    .limit(1);
  if (!org) {
    [org] = await db()
      .insert(organizations)
      .values({ name: payload.company, ownerUserId: user.id })
      .onConflictDoNothing()
      .returning({ id: organizations.id });
  }

  if (payload.passwordSource === "deployment" && org) {
    const unclaimed = (await deploymentsFor(email)).filter((d) => !d.organizationId).map((d) => d.id);
    if (unclaimed.length) {
      await db()
        .update(deployments)
        .set({ organizationId: org.id })
        .where(and(inArray(deployments.id, unclaimed), isNull(deployments.organizationId)));
    }
  }

  return { ok: true, userId: user.id };
}

/** Re-sends this browser's pending signup code. Silent when there's nothing to re-send. */
export async function resendVerification(rawEmail: string, browserNonce: string | null): Promise<void> {
  if (!browserNonce) return;
  const email = normalizeEmail(rawEmail);
  const payload = await pendingSignup(email, browserNonce);
  if (payload) await issueCode(email, "verify_email", { browserNonce, payload });
}

// ---------------------------------------------------------------------------------------------------------------

const BAD_LOGIN = { ok: false as const, error: "Incorrect email or password." };

export async function logIn(rawEmail: string, password: string): Promise<AuthResult> {
  const email = normalizeEmail(rawEmail);
  if (emailProblem(email) || !password) return BAD_LOGIN;

  const user = await findUser(email);
  if (!user) {
    await verifyPassword(password, null);
    return BAD_LOGIN;
  }

  let ok: boolean;
  if (user.passwordSource === "deployment") {
    // The linked deployment is the source of truth. The local hash is only a fallback for when it can't answer
    // (e.g. suspended for non-payment, so the customer can still sign in and pay), and is refreshed on success.
    const [deployment] = await deploymentsFor(email);
    const check = deployment ? await checkDeploymentPassword(deployment.siteUrl, email, password) : "unreachable";
    if (check === "valid") {
      ok = true;
      if (!(await verifyPassword(password, user.passwordHash))) {
        await db()
          .update(users)
          .set({ passwordHash: await hashPassword(password) })
          .where(eq(users.id, user.id));
      }
    } else if (check === "invalid") {
      ok = false;
    } else {
      ok = await verifyPassword(password, user.passwordHash);
    }
  } else {
    ok = await verifyPassword(password, user.passwordHash);
  }

  // Accounts only exist once verified, so an unverified row (none are created today) is treated as absent.
  if (!ok || !user.emailVerifiedAt) return BAD_LOGIN;
  return { ok: true, userId: user.id };
}

// ---------------------------------------------------------------------------------------------------------------

/** Always looks the same to the caller, whether or not the account exists. */
export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (emailProblem(email)) return;
  const user = await findUser(email);
  if (!user?.emailVerifiedAt) return;

  if (user.passwordSource === "deployment") {
    const [deployment] = await deploymentsFor(email);
    if (deployment) {
      // Changing it here would make the two drift apart: the deployment owns this password.
      await sendEmail({
        to: email,
        subject: "Resetting your Obsidura password",
        text: [
          `Your Obsidura account uses the same password as ${deployment.name}.`,
          "",
          `To change it, use "Forgot password" on its sign-in page: ${deployment.siteUrl}`,
          "",
          "Your new password will then work here too.",
          "",
          "Obsidura",
        ].join("\n"),
      });
      return;
    }
  }
  await issueCode(email, "reset_password");
}

export async function completePasswordReset(input: {
  email: string;
  code: string;
  password: string;
}): Promise<AuthResult> {
  const email = normalizeEmail(input.email);
  const pwError = passwordProblem(input.password);
  if (pwError) return { ok: false, error: pwError, field: "password" };

  const user = await findUser(email);
  if (!user || user.passwordSource !== "local" || !(await consumeCode(email, "reset_password", input.code.trim()))) {
    return { ok: false, error: "That code is incorrect or has expired.", field: "code" };
  }

  await db()
    .update(users)
    .set({ passwordHash: await hashPassword(input.password), emailVerifiedAt: user.emailVerifiedAt ?? new Date() })
    .where(eq(users.id, user.id));
  await destroyAllSessions(user.id);
  return { ok: true, userId: user.id };
}
