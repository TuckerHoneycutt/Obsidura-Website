import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: no session cookie, no account page. The real check (is the session valid?) runs in
// each page and Server Action through requireUser(), which the proxy doesn't cover.
const SESSION_COOKIES = ["__Secure-obsidura_session", "__Host-obsidura_session", "obsidura_session"];

const ARCHIVE_HOST = "archive.obsidura.com";
// The marketing site's own hosts: /archive there moves to the subdomain. Elsewhere (localhost, deploy previews)
// /archive is served in place, so it can be checked without the subdomain.
const SITE_HOSTS = new Set(["obsidura.com", "www.obsidura.com"]);
// Shared with the marketing site rather than part of the archive: signing in, the API, Next's own files.
const ARCHIVE_PASSTHROUGH = /^\/(?:_next|api|login|signup|reset-password|account)(?:\/|$)/;

function hostOf(request: NextRequest): string {
  // The Host header, not X-Forwarded-Host: Netlify sets Host itself, while X-Forwarded-Host is whatever the visitor sent.
  return (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
}

/**
 * Passes the archive's URL prefix on to the pages, replacing anything the visitor sent. On the subdomain it's sent
 * as "root", not "": an empty header value doesn't survive to the pages in production.
 */
function withBase(request: NextRequest, base: "" | "/archive" | null): Headers {
  const headers = new Headers(request.headers);
  if (base === null) headers.delete("x-archive-base");
  else headers.set("x-archive-base", base || "root");
  return headers;
}

export function proxy(request: NextRequest) {
  const host = hostOf(request);
  const { pathname, search } = request.nextUrl;

  // archive.obsidura.com (and archive.localhost locally): the archive is the whole site.
  if (host.startsWith("archive.")) {
    // One address per page: /archive/005 on the subdomain is just /005.
    if (pathname === "/archive" || pathname.startsWith("/archive/")) {
      const path = pathname.slice("/archive".length) || "/";
      return NextResponse.redirect(new URL(path + search, `${request.nextUrl.protocol}//${request.headers.get("host")}`), 308);
    }
    // Files (/icon.svg, /robots.txt) and the shared routes are served as they are.
    if (ARCHIVE_PASSTHROUGH.test(pathname) || /\.[a-z0-9]+$/i.test(pathname)) {
      return account(request) ?? NextResponse.next({ request: { headers: withBase(request, null) } });
    }
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/archive" : `/archive${pathname}`;
    return NextResponse.rewrite(url, { request: { headers: withBase(request, "") } });
  }

  if (pathname === "/archive" || pathname.startsWith("/archive/")) {
    if (SITE_HOSTS.has(host)) {
      return NextResponse.redirect(`https://${ARCHIVE_HOST}${pathname.slice("/archive".length) || "/"}${search}`, 308);
    }
    return NextResponse.next({ request: { headers: withBase(request, "/archive") } });
  }

  return account(request) ?? NextResponse.next({ request: { headers: withBase(request, null) } });
}

/** /account without a session cookie goes to the login page; null when there's nothing to do. */
function account(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/account" && !pathname.startsWith("/account/")) return null;
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  // Local design previews of the account page (app/account/preview-data.ts); never in production.
  const devPreview = process.env.NODE_ENV !== "production" && request.nextUrl.searchParams.has("preview");
  if (hasSession || devPreview) return null;
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything but Next's static build output and image optimizer, which never need host routing.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
