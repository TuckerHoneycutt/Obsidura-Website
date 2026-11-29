import Link from "next/link";
import { hoverLine } from "@/components/archive/shell";
import { getAuthor } from "@/lib/archive/authors";
import type { ArchiveEntry } from "@/lib/archive/data";
import { formatNumber, formatStamp } from "@/lib/archive/format";
import { archivePath } from "@/lib/archive/paths";

const paragraphs = (body: string) => body.split(/\n\s*\n/).filter((p) => p.trim());

/** "Jarrett — 29.11.2026 / 23:04": who and when, filled in from the entry itself. */
export function EntryByline({ entry }: { entry: ArchiveEntry }) {
  return (
    <p className="text-[14px] leading-snug text-[#AAA]">
      {getAuthor(entry.author)?.label ?? "Obsidura"} &mdash;{" "}
      <time dateTime={entry.publishedAt.toISOString()}>{formatStamp(entry.publishedAt)}</time>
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
        return (
          <li key={e.number} className="border-b border-[#292929] py-[25px] first:pt-0">
            <article>
              <p className="text-[11px] leading-none tracking-[2px] text-[#888]">{formatNumber(e.number)}</p>
              <h2 className="mt-[12px] text-[32px] leading-[1.05] text-white">
                <Link href={href} className={hoverLine}>
                  {e.title}
                </Link>
              </h2>
              <div className="mt-[12px]">
                <EntryByline entry={e} />
              </div>
              <p className="mt-[18px] max-w-[620px] text-[18px] leading-[1.5] text-white">{paragraphs(e.body)[0]}</p>
            </article>
          </li>
        );
      })}
    </ol>
  );
}

/** A whole entry: blank lines start paragraphs, single line breaks stay. */
export function EntryBody({ body }: { body: string }) {
  return (
    <div className="flex max-w-[620px] flex-col gap-[1em] text-[18px] leading-[1.5] text-white">
      {paragraphs(body).map((para, i) => (
        <p key={i} className="whitespace-pre-line">
          {para}
        </p>
      ))}
    </div>
  );
}
