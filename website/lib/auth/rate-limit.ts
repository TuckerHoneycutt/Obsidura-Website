import "server-only";

import { and, count, eq, gt, lt } from "drizzle-orm";

import { db, schema } from "@/lib/db";

const { authAttempts } = schema;

export type Limit = { bucket: string; max: number; windowMs: number };

/** Common limits. Buckets are keyed by email and by IP so neither alone can be used to grind. */
export const limits = {
  loginEmail: (email: string): Limit => ({ bucket: `login:email:${email}`, max: 10, windowMs: 15 * 60_000 }),
  loginIp: (ip: string): Limit => ({ bucket: `login:ip:${ip}`, max: 30, windowMs: 15 * 60_000 }),
  signupIp: (ip: string): Limit => ({ bucket: `signup:ip:${ip}`, max: 10, windowMs: 60 * 60_000 }),
  codeEmail: (email: string): Limit => ({ bucket: `code:email:${email}`, max: 5, windowMs: 60 * 60_000 }),
  resetIp: (ip: string): Limit => ({ bucket: `reset:ip:${ip}`, max: 10, windowMs: 60 * 60_000 }),
};

/** True when the bucket has used up its allowance (failed attempts only). */
export async function isLimited({ bucket, max, windowMs }: Limit): Promise<boolean> {
  const since = new Date(Date.now() - windowMs);
  const [row] = await db()
    .select({ n: count() })
    .from(authAttempts)
    .where(and(eq(authAttempts.bucket, bucket), gt(authAttempts.createdAt, since), eq(authAttempts.succeeded, false)));
  return (row?.n ?? 0) >= max;
}

export async function recordAttempt(bucket: string, succeeded = false): Promise<void> {
  await db().insert(authAttempts).values({ bucket, succeeded });
  // Opportunistic cleanup, ~1% of writes: nothing looks back further than a day.
  if (Math.random() < 0.01) {
    await db()
      .delete(authAttempts)
      .where(lt(authAttempts.createdAt, new Date(Date.now() - 24 * 60 * 60_000)));
  }
}

/** Clears an email's failed-login count after a successful login. */
export async function clearAttempts(bucket: string): Promise<void> {
  await db().delete(authAttempts).where(eq(authAttempts.bucket, bucket));
}
