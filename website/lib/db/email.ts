/** The one way emails are written to and looked up in the database. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
