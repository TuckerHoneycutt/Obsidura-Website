import Link from "next/link";
import { hoverLine } from "@/components/archive/shell";
import { getAuthor } from "@/lib/archive/authors";
import type { ArchiveEntry } from "@/lib/archive/data";
import { formatNumber, formatStamp } from "@/lib/archive/format";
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
function opening(body: string): string {
  for (const b of blocks(body)) if (b.kind === "text") return b.text;
  return "";
}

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
              <p className="mt-[18px] max-w-[620px] text-[18px] leading-[1.5] text-white">{opening(e.body)}</p>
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
