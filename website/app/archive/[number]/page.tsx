import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EntryBody, EntryByline } from "@/components/archive/entries";
import { ArchiveShell, hoverLine } from "@/components/archive/shell";
import { deleteEntryAction } from "@/lib/archive/actions";
import { getAuthor } from "@/lib/archive/authors";
import { getEntry, parseNumber } from "@/lib/archive/data";
import { formatNumber } from "@/lib/archive/format";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase, archivePath } from "@/lib/archive/paths";

type Params = Promise<{ number: string }>;

async function load(params: Params) {
  const n = parseNumber((await params).number);
  return n ? getEntry(n) : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const entry = await load(params);
  return entry
    ? { title: entry.title ? `${formatNumber(entry.number)} · ${entry.title}` : formatNumber(entry.number), alternates: { canonical: `/${formatNumber(entry.number)}` } }
    : {};
}

export default async function EntryPage({ params }: { params: Params }) {
  const [entry, viewer, base] = await Promise.all([load(params), currentAuthor(), archiveBase()]);
  if (!entry) notFound();
  const author = getAuthor(entry.author);
  const mine = viewer?.slug === entry.author;
  const edited = entry.updatedAt.getTime() - entry.publishedAt.getTime() > 60_000;

  return (
    <ArchiveShell
      base={base}
      active={null}
      owner={!!viewer}
      label={
        <Link href={archivePath(base)} className={hoverLine}>
          Writings
        </Link>
      }
      aside={
        author ? (
          <Link href={archivePath(base, `/author/${author.slug}`)} className={hoverLine}>
            {author.label}
          </Link>
        ) : null
      }
    >
      <article>
        <p className="text-[11px] leading-none tracking-[2px] text-[#888]">{formatNumber(entry.number)}</p>
        {entry.title ? <h2 className="mt-[12px] max-w-[620px] text-[32px] leading-[1.05] text-white">{entry.title}</h2> : null}
        <div className="mt-[12px] flex flex-wrap items-baseline gap-x-[14px]">
          <EntryByline entry={entry} />
          {edited ? <span className="text-[14px] text-[#888]">edited</span> : null}
        </div>
        <div className="mt-[30px] border-t border-[#292929] pt-[30px]">
          <EntryBody body={entry.body} />
        </div>
        {mine ? (
          <div className="mt-[50px] flex items-baseline gap-[28px] border-t border-[#292929] pt-[25px] text-[14px]">
            <Link
              href={archivePath(base, `/${formatNumber(entry.number)}/edit`)}
              className={`${hoverLine} text-[#999] hover:text-white`}
            >
              Edit
            </Link>
            <form action={deleteEntryAction}>
              <input type="hidden" name="key" value={entry.key} />
              <button type="submit" className={`${hoverLine} cursor-pointer text-[#999] hover:text-white`}>
                Delete
              </button>
            </form>
          </div>
        ) : null}
      </article>
    </ArchiveShell>
  );
}
