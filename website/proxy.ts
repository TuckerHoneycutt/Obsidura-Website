import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: no session cookie, no account page. The real check (is the session valid?) runs in
// each page and Server Action through requireUser(), which the proxy doesn't cover.
const SESSION_COOKIES = ["__Host-obsidura_session", "obsidura_session"];

export function proxy(request: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  // Local design previews of the account page (app/account/preview-data.ts); never in production.
  const devPreview = process.env.NODE_ENV !== "production" && request.nextUrl.searchParams.has("preview");
  if (!hasSession && !devPreview) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*"],
};
