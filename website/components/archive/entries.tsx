import Link from "next/link";
import { hoverLine } from "@/components/archive/shell";
import { getAuthor } from "@/lib/archive/authors";
import type { ArchiveEntry } from "@/lib/archive/data";
import { When } from "@/components/archive/when";
import { formatNumber } from "@/lib/archive/format";
import { archivePath } from "@/lib/archive/paths";

const paragraphs = (body: string) => body.split(/\n\s*\n/).filter((p) => p.trim());

// Attachments are lines of their own, as the editor inserts them: ![caption](url) for a picture, [name](url) for
// a file. Only files uploaded to the archive are shown that way; anything else stays plain text.
const FILE_URL = String.raw`/api/archive/files/[a-f0-9]{16}/[\w.-]+`;
const PICTURE = new RegExp(String.raw`^!\[([^\]]*)\]\((${FILE_URL})\)$`);
const DOWNLOAD = new RegExp(String.raw`^\[([^\]]+)\]\((${FILE_URL})\)$`);

type Block =
  | { kind: "text"; text: string }
  | { kind: "picture"; label: string; url: string }
  | { kind: "file"; label: string; url: string };

function blocks(body: string): Block[] {
  return paragraphs(body).map((para) => {
    const line = para.trim();
    const picture = PICTURE.exec(line);
    if (picture) return { kind: "picture", label: picture[1].trim(), url: picture[2] };
    const file = DOWNLOAD.exec(line);
    if (file) return { kind: "file", label: file[1].trim(), url: file[2] };
    return { kind: "text", text: para };
  });
}

/** The first paragraph of writing, skipping pictures and files: the list's preview of an entry. */
/** The entry's first picture, for its preview in the list. */
function firstPicture(body: string): { label: string; url: string } | null {
  for (const b of blocks(body)) if (b.kind === "picture") return b;
  return null;
}

function opening(body: string): string {
  for (const b of blocks(body)) if (b.kind === "text") return b.text;
  return "";
}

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
              <p className="text-[11px] leading-none tracking-[2px] text-[#888]">{formatNumber(e.number)}</p>
              <h2 className="mt-[12px] text-[32px] leading-[1.05] text-white">
                <Link href={href} className={hoverLine}>
                  {e.title}
                </Link>
              </h2>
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

/** A whole entry: blank lines start paragraphs, single line breaks stay; pictures and files in their places. */
export function EntryBody({ body }: { body: string }) {
  return (
    <div className="flex max-w-[620px] flex-col gap-[1em] text-[18px] leading-[1.5] text-white">
      {blocks(body).map((block, i) =>
        block.kind === "picture" ? (
          <figure key={i} className="my-[0.5em]">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploads of any size, served from the archive */}
            <img src={block.url} alt={block.label} loading="lazy" className="w-full" />
            {block.label ? <figcaption className="mt-[10px] text-[14px] text-[#AAA]">{block.label}</figcaption> : null}
          </figure>
        ) : block.kind === "file" ? (
          <p key={i}>
            <a href={block.url} download className={`${hoverLine} text-white`}>
              {block.label}
            </a>{" "}
            <span className="text-[14px] text-[#888]">Download</span>
          </p>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {block.text}
          </p>
        ),
      )}
    </div>
  );
}
