/**
 * Same rule the auth actions apply to `?next=`: only same-site paths, so a
 * crafted link can't bounce someone off-site after they sign in.
 */
export function safeNext(value: string | string[] | undefined): string {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path) return "/account";
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\")
    ? path
    : "/account";
}

/** `/login` or `/signup`, carrying `next` along unless it's the default. */
export function withNext(href: string, next: string): string {
  return next === "/account" ? href : `${href}?next=${encodeURIComponent(next)}`;
}
