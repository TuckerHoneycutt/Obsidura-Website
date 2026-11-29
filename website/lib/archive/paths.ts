import "server-only";

import { headers } from "next/headers";

/**
 * Where the archive lives in the current request's URLs. On archive.obsidura.com (and archive.localhost) it is
 * the whole site, so paths start at "/"; anywhere else (localhost:3000, deploy previews) it sits under
 * "/archive". The proxy decides and passes it on; it always overwrites what the visitor sent.
 */
export async function archiveBase(): Promise<"" | "/archive"> {
  return (await headers()).get("x-archive-base") === "" ? "" : "/archive";
}

/** A path inside the archive, e.g. archivePath(base, "/005") → "/005" or "/archive/005". */
export function archivePath(base: string, path = "/"): string {
  if (path === "/") return base || "/";
  return `${base}${path}`;
}
