import { getSessionUser } from "@/lib/auth/session";

// Tells the nav whether to show "Log in" or "Account". Asked from the browser so the marketing pages stay static
// (reading the session in the layout would make every page render per request).
export async function GET() {
  let signedIn = false;
  try {
    const user = await getSessionUser();
    signedIn = !!user?.emailVerifiedAt;
  } catch {
    // No database (e.g. local dev without Netlify): treat as signed out.
  }
  return Response.json({ signedIn }, { headers: { "Cache-Control": "private, no-store" } });
}
