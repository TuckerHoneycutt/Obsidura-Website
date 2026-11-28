import "server-only";

import { headers } from "next/headers";

// The portal page a form was sent from (`/account`, or a dev alternative like `/account_2`), so actions bring the
// customer back to the view they were on. Only same-origin portal paths are trusted; anything else falls back.
const PORTAL_PATH = /^\/account(_\d+)?$/;

/**
 * Where to send the customer after an action, with `notice` set (and other query values kept).
 * `fallback` is the original portal location for that action.
 */
export async function portalReturn(notice: string, fallback: { path: string; params?: Record<string, string> }): Promise<string> {
  const h = await headers();
  let url: URL | null = null;
  try {
    const ref = h.get("referer");
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (ref) {
      const parsed = new URL(ref);
      if (parsed.host === host && PORTAL_PATH.test(parsed.pathname)) url = parsed;
    }
  } catch {
    url = null;
  }
  const out = new URLSearchParams(url ? url.search : new URLSearchParams(fallback.params).toString());
  out.delete("notice");
  out.delete("checkout");
  out.delete("session_id");
  out.set("notice", notice);
  return `${url?.pathname ?? fallback.path}?${out.toString()}`;
}
