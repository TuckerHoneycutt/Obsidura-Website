import Link from "next/link";
import type { ReactNode } from "react";
import { Subscribe } from "@/components/archive/subscribe";
import { AUTHORS, type Author } from "@/lib/archive/authors";
import { roman } from "@/lib/archive/format";
import { archivePath } from "@/lib/archive/paths";
import { logOutAction } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

/** Underline on hover, 5px below the text: the archive's one hover effect. */
export const hoverLine = "underline-offset-[5px] decoration-1 hover:underline";
/** 11px caps for section labels and table headings. */
export const labelClass = "text-[11px] leading-none tracking-[1.7px] text-[#999] uppercase";

export type ArchiveSection = "all" | Author["slug"] | "index" | "about" | "new" | null;

/** ARCHIVE, top left, linking home. */
export function Brand({ base }: { base: string }) {
  return (
    <Link href={archivePath(base)} className="block w-max text-[13px] leading-none tracking-[4px] text-[#AAA] transition-colors hover:text-white">
      ARCHIVE
    </Link>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("text-[17px] leading-tight", hoverLine, active ? "text-white underline" : "text-[#999] hover:text-white")}
    >
      {children}
    </Link>
  );
}

function ArchiveNav({ base, active, owner }: { base: string; active: ArchiveSection; owner: boolean }) {
  return (
    <nav aria-label="Archive" className="flex flex-wrap gap-x-[22px] gap-y-[14px] min-[680px]:flex-col min-[680px]:items-start">
      <NavLink href={archivePath(base)} active={active === "all"}>
        All writings
      </NavLink>
      {AUTHORS.map((a) => (
        <NavLink key={a.slug} href={archivePath(base, `/author/${a.slug}`)} active={active === a.slug}>
          {a.label}
        </NavLink>
      ))}
      {/* A wider step between the writings and the pages about them. */}
      <span aria-hidden className="hidden min-[680px]:block min-[680px]:h-[18px]" />
      <NavLink href={archivePath(base, "/index")} active={active === "index"}>
        Index
      </NavLink>
      <NavLink href={archivePath(base, "/about")} active={active === "about"}>
        About
      </NavLink>
      {owner ? (
        <NavLink href={archivePath(base, "/new")} active={active === "new"}>
          New entry
        </NavLink>
      ) : null}
    </nav>
  );
}

/** What the archive is, Obsidura, the year in numerals, and the authors' way in (or out). */
function Colophon({ base, owner }: { base: string; owner: boolean }) {
  const quiet = cn(hoverLine, "cursor-pointer text-[#888] hover:text-white");
  return (
    <div className="text-[12px] leading-[2] text-[#888]">
      {/* The same gray as the inactive navigation above (About, Index). */}
      <p className="text-[#999]">A collection of writings</p>
      <p>Obsidura © {roman(new Date().getFullYear())}</p>
      {owner ? (
        <form action={logOutAction} className="mt-[10px]">
          <button type="submit" className={quiet}>
            Sign out
          </button>
        </form>
      ) : (
        // For the authors: signing in leads straight to a new entry.
        <Link href={`/login?next=${encodeURIComponent(archivePath(base, "/new"))}`} className={cn(quiet, "mt-[10px] block w-max")}>
          Sign in
        </Link>
      )}
    </div>
  );
}

/**
 * Every archive page but the index: the sidebar (name, navigation, subscription, colophon) and the column of
 * writing beside it, under a row of section labels.
 */
export function ArchiveShell({
  base,
  active,
  owner,
  label,
  aside,
  children,
}: {
  base: string;
  active: ArchiveSection;
  owner: boolean;
  label: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-[1060px] grid-cols-1 p-[30px] min-[680px]:grid-cols-[145px_minmax(0,1fr)] min-[680px]:gap-x-[38px]">
      <aside className="min-[680px]:sticky min-[680px]:top-[30px] min-[680px]:flex min-[680px]:h-[calc(100svh-60px)] min-[680px]:flex-col">
        <Brand base={base} />
        <div className="mt-[34px] min-[680px]:mt-[58px]">
          <ArchiveNav base={base} active={active} owner={owner} />
        </div>
        {/* Wide screens: subscription and colophon at the foot of the sidebar. Phones: after the writing. */}
        <div className="mt-auto hidden pt-12 min-[680px]:block">
          <Subscribe id="subscribe-side" />
          <div className="mt-[26px]">
            <Colophon base={base} owner={owner} />
          </div>
        </div>
      </aside>

      <main id="content" tabIndex={-1} className="mt-[50px] min-w-0 outline-none min-[680px]:mt-[1px]">
        <div className="flex items-baseline justify-between gap-6">
          <h1 className={labelClass}>{label}</h1>
          {aside ? <p className={labelClass}>{aside}</p> : null}
        </div>
        <div className="mt-[44px]">{children}</div>
      </main>

      <div className="mt-[70px] border-t border-[#292929] pt-[30px] min-[680px]:hidden">
        <Subscribe id="subscribe-foot" />
        <div className="mt-[26px]">
          <Colophon base={base} owner={owner} />
        </div>
      </div>
    </div>
  );
}
