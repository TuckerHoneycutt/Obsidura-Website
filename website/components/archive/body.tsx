/**
 * An entry's text as readers see it, shared by the entry page and the editor's preview (so it can't import
 * anything server-only).
 */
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

/** Every picture in the text, in order: the editor's thumbnails. */
export function pictures(body: string): { label: string; url: string }[] {
  return blocks(body).flatMap((b) => (b.kind === "picture" ? [b] : []));
}

/** The entry's first picture, for its preview in the list. */
export function firstPicture(body: string): { label: string; url: string } | null {
  for (const b of blocks(body)) if (b.kind === "picture") return b;
  return null;
}

/** The first paragraph of writing, skipping pictures and files: the list's preview of an entry. */
export function opening(body: string): string {
  for (const b of blocks(body)) if (b.kind === "text") return b.text;
  return "";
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
            <a href={block.url} download className="text-white underline-offset-[5px] decoration-1 hover:underline">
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
