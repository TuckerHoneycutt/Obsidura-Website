import Link from "next/link";
import { hoverLine } from "@/components/archive/shell";
import { getAuthor } from "@/lib/archive/authors";
import type { ArchiveEntry } from "@/lib/archive/data";
import { When } from "@/components/archive/when";
import { formatNumber } from "@/lib/archive/format";
import { archivePath } from "@/lib/archive/paths";
import { firstPicture, opening } from "@/components/archive/body";

export { EntryBody } from "@/components/archive/body";

/** "Jarrett — September 3, 2026 at 6:00 pm": who and when, filled in from the entry itself. */
export function EntryByline({ entry }: { entry: ArchiveEntry }) {
  return (
    <p className="text-[14px] leading-snug text-[#AAA]">
      {getAuthor(entry.author)?.label ?? "Obsidura"} &mdash;{" "}
      <When date={entry.publishedAt.toISOString()} />
    </p>
  );
}

/** The writings, newest first: number, title, byline and opening paragraph, each closed by a rule. */
export function EntryList({ entries, base, empty }: { entries: ArchiveEntry[]; base: string; empty: string }) {
  if (!entries.length) return <p className="text-[18px] leading-[1.5] text-[#AAA]">{empty}</p>;
  return (
    <ol>
      {entries.map((e) => {
        const href = archivePath(base, `/${formatNumber(e.number)}`);
        const picture = firstPicture(e.body);
        const text = opening(e.body);
        return (
          <li key={e.key} className="border-b border-[#292929] py-[25px] first:pt-0">
            <article>
              {/* Untitled entries: the number is the link. */}
              <p className="text-[11px] leading-none tracking-[2px] text-[#888]">
                {e.title ? (
                  formatNumber(e.number)
                ) : (
                  <Link href={href} className={hoverLine}>
                    {formatNumber(e.number)}
                  </Link>
                )}
              </p>
              {e.title ? (
                <h2 className="mt-[12px] text-[32px] leading-[1.05] text-white">
                  <Link href={href} className={hoverLine}>
                    {e.title}
                  </Link>
                </h2>
              ) : null}
              <div className="mt-[12px]">
                <EntryByline entry={e} />
              </div>
              {picture ? (
                <Link href={href} tabIndex={-1} aria-hidden className="mt-[22px] block max-w-[620px]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- uploads of any size, served from the archive */}
                  <img src={picture.url} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />
                </Link>
              ) : null}
              {text ? <p className="mt-[18px] max-w-[620px] text-[18px] leading-[1.5] text-white">{text}</p> : null}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
