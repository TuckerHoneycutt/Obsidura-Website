import "server-only";

import bcrypt from "bcryptjs";

// bcrypt is the format Kratos imports as `credentials.password.config.hashed_password`, which is how a future
// deployment gets the same password without us ever holding the plaintext.
const COST = 12;

export const PASSWORD_MIN = 10;
// bcrypt only reads the first 72 bytes; longer passwords would silently match on their prefix.
export const PASSWORD_MAX_BYTES = 72;

// A real hash of a random string, compared against when the account doesn't exist,
// so "no such user" takes as long as "wrong password". Made once per process.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash(crypto.randomUUID(), COST));

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) return "Use a shorter password (72 bytes at most).";
  return null;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    await bcrypt.compare(password, await getDummyHash());
    return false;
  }
  return bcrypt.compare(password, hash);
}
