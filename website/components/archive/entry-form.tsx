"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { blocks as parseBlocks, EntryBody } from "@/components/archive/body";
import type { EntryFormState } from "@/lib/archive/actions";
import { cn } from "@/lib/utils";

const tabClass = (active: boolean) =>
  cn("cursor-pointer underline-offset-[5px] decoration-1 hover:underline", active ? "text-white underline" : "text-[#999] hover:text-white");
const quietButton = "cursor-pointer text-[#999] underline-offset-[5px] decoration-1 hover:text-white hover:underline disabled:cursor-wait";
const textClass = "block w-full resize-none overflow-hidden bg-transparent text-[18px] leading-[1.5] text-white outline-none placeholder:text-[#777]";

// Same limit as the upload route (lib/archive/files.ts); photos above it, or wider than this, are shrunk first.
const MAX_BYTES = 4_500_000;
const MAX_SIDE = 2400;
const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Large photos are scaled down in the browser (to WebP) so they upload quickly and fit the size limit. */
async function shrink(file: File): Promise<File> {
  if (!RESIZABLE.has(file.type)) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= MAX_BYTES) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
}

/**
 * The editor's pieces: runs of text, and the pictures and files between them. Saved as the same plain text
 * readers' pages read (blank lines between paragraphs, ![caption](url) and [name](url) on lines of their own).
 */
type Piece =
  | { id: number; kind: "text"; text: string }
  | { id: number; kind: "picture" | "file"; label: string; url: string };

let nextId = 1;
const newId = () => nextId++;

function toPieces(body: string): Piece[] {
  const pieces: Piece[] = [];
  for (const b of parseBlocks(body)) {
    const last = pieces.at(-1);
    if (b.kind === "text") {
      if (last?.kind === "text") last.text += `\n\n${b.text}`;
      else pieces.push({ id: newId(), kind: "text", text: b.text });
    } else {
      pieces.push({ id: newId(), kind: b.kind, label: b.label, url: b.url });
    }
  }
  // Always somewhere to type, before the first attachment and after the last.
  if (pieces[0]?.kind !== "text") pieces.unshift({ id: newId(), kind: "text", text: "" });
  if (pieces.at(-1)?.kind !== "text") pieces.push({ id: newId(), kind: "text", text: "" });
  return pieces;
}

const clean = (s: string) => s.replace(/[[\]()]/g, "").trim();

function toBody(pieces: Piece[]): string {
  return pieces
    .map((p) =>
      p.kind === "text" ? p.text.trim() : p.kind === "picture" ? `![${clean(p.label)}](${p.url})` : `[${clean(p.label) || "File"}](${p.url})`,
    )
    .filter(Boolean)
    .join("\n\n");
}

/** Grows a text box to fit what's in it, so the entry reads as one page rather than boxes with scrollbars. */
function fit(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

/** Writing or editing an entry: a title and the text. Number, author and time are added on publishing. */
export function EntryForm({
  action,
  entryKey,
  initial,
  cancelHref,
  submitLabel,
  pendingLabel,
  note,
}: {
  action: (state: EntryFormState, form: FormData) => Promise<EntryFormState>;
  entryKey?: number;
  initial: { title: string; body: string };
  cancelHref: string;
  submitLabel: string;
  pendingLabel: string;
  note: string;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const [pieces, setPieces] = useState<Piece[]>(() => toPieces(initial.body));
  const [title, setTitle] = useState(initial.title);
  const [preview, setPreview] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Where new attachments go: the text box last used. Its cursor is read when attaching (a text box keeps its
  // selection after it loses focus), or set just after the previous attachment.
  const caret = useRef<{ id: number; el: HTMLTextAreaElement | null; at?: number } | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const body = toBody(pieces);
  const textRef = useRef<HTMLDivElement>(null);

  // Splitting or joining text changes boxes' contents without typing: refit them all.
  useEffect(() => {
    textRef.current?.querySelectorAll("textarea").forEach((el) => fit(el));
  }, [pieces, preview]);

  const remember = (id: number, el: HTMLTextAreaElement) => {
    caret.current = { id, el };
  };

  const update = (id: number, change: Partial<{ text: string; label: string }>) =>
    setPieces((all) => all.map((p) => (p.id === id ? ({ ...p, ...change } as Piece) : p)));

  /** Takes an attachment out and joins the text around it back together. */
  function remove(id: number) {
    setPieces((all) => {
      const i = all.findIndex((p) => p.id === id);
      const before = all[i - 1];
      const after = all[i + 1];
      if (before?.kind === "text" && after?.kind === "text") {
        const joined = [before.text.trim(), after.text.trim()].filter(Boolean).join("\n\n");
        return [...all.slice(0, i - 1), { ...before, text: joined }, ...all.slice(i + 2)];
      }
      return all.filter((p) => p.id !== id);
    });
  }

  /** Puts an attachment where the cursor was, splitting that text in two; at the end if no box was used yet. */
  function insert(item: Omit<Extract<Piece, { kind: "picture" | "file" }>, "id">) {
    const last = caret.current;
    const spot = last ? { id: last.id, at: last.at ?? last.el?.selectionStart ?? Number.MAX_SAFE_INTEGER } : null;
    const tailId = newId();
    setPieces((all) => {
      const target = spot ? all.findIndex((p) => p.id === spot.id) : -1;
      const i = target >= 0 ? target : all.length - 1;
      const host = all[i];
      if (host?.kind !== "text") return [...all, { id: newId(), ...item }, { id: tailId, kind: "text", text: "" }];
      const at = target >= 0 && spot ? Math.min(spot.at, host.text.length) : host.text.length;
      const head = { ...host, text: host.text.slice(0, at).replace(/\s+$/, "") };
      const tail: Piece = { id: tailId, kind: "text", text: host.text.slice(at).replace(/^\s+/, "") };
      return [...all.slice(0, i), head, { id: newId(), ...item }, tail, ...all.slice(i + 1)];
    });
    // The next attachment goes after this one.
    caret.current = { id: tailId, el: null, at: 0 };
  }

  async function attach(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    for (const original of Array.from(files)) {
      setUploading(original.name);
      try {
        const file = await shrink(original);
        const data = new FormData();
        data.set("file", file);
        const response = await fetch("/api/archive/upload", { method: "POST", body: data });
        const result = (await response.json().catch(() => ({}))) as { url?: string; image?: boolean; error?: string };
        if (!response.ok || !result.url) {
          setUploadError(result.error ?? `Couldn't attach ${original.name}. Try again.`);
          break;
        }
        insert(
          result.image
            ? { kind: "picture", url: result.url, label: original.name.replace(/\.[^.]+$/, "") }
            : { kind: "file", url: result.url, label: original.name },
        );
      } catch {
        setUploadError(`Couldn't attach ${original.name}. Check the connection and try again.`);
        break;
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const firstText = pieces.findIndex((p) => p.kind === "text");

  return (
    <form action={formAction} className="max-w-[620px]">
      {entryKey ? <input type="hidden" name="key" value={entryKey} /> : null}
      {/* What's saved: the pieces written out as plain text. */}
      <input type="hidden" name="body" value={body} />

      <div role="tablist" aria-label="Editor" className="mb-[26px] flex gap-[22px] text-[14px]">
        <button type="button" role="tab" aria-selected={!preview} onClick={() => setPreview(false)} className={tabClass(!preview)}>
          Write
        </button>
        <button type="button" role="tab" aria-selected={preview} onClick={() => setPreview(true)} className={tabClass(preview)}>
          Preview
        </button>
      </div>

      {preview ? (
        <div className="min-h-[18rem]">
          <h2 className="text-[32px] leading-[1.05] text-white">{title.trim() || "Untitled"}</h2>
          <div className="mt-[30px] border-t border-[#292929] pt-[30px]">
            {body ? <EntryBody body={body} /> : <p className="text-[18px] text-[#777]">Nothing written yet.</p>}
          </div>
        </div>
      ) : null}

      {/* Hidden, not removed, while previewing: the title field still goes with the form. */}
      <div className={preview ? "hidden" : undefined}>
        <label htmlFor="entry-title" className="sr-only">
          Title
        </label>
        <input
          id="entry-title"
          name="title"
          required
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="w-full border-b border-[#555] bg-transparent pb-[10px] text-[32px] leading-[1.05] text-white outline-none placeholder:text-[#777] focus:border-[#999]"
        />

        {/* The text, with pictures and files shown where they sit in the entry. */}
        <div ref={textRef} className="mt-[30px] min-h-[18rem] border-b border-[#555] pb-[14px] focus-within:border-[#999]">
          {pieces.map((p, i) =>
            p.kind === "text" ? (
              <textarea
                key={p.id}
                ref={fit}
                aria-label={i === firstText ? "Entry" : "Entry, continued"}
                rows={1}
                value={p.text}
                onChange={(e) => {
                  update(p.id, { text: e.target.value });
                  fit(e.target);
                  remember(p.id, e.target);
                }}
                onFocus={(e) => remember(p.id, e.currentTarget)}
                placeholder={i === firstText ? "Write the entry. Leave a blank line between paragraphs." : ""}
                className={cn(
                  textClass,
                  // Alone, the box is the whole writing area; between attachments, an empty one stays slim.
                  pieces.length === 1 && "min-h-[16rem]",
                  i > 0 && (p.text ? "mt-[14px]" : "mt-[6px]"),
                )}
              />
            ) : p.kind === "picture" ? (
              <figure key={p.id} className="mt-[18px]">
                {/* eslint-disable-next-line @next/next/no-img-element -- the author's own upload */}
                <img src={p.url} alt={p.label} className="w-full" />
                <div className="mt-[10px] flex items-baseline gap-[14px]">
                  <input
                    aria-label="Caption"
                    value={p.label}
                    onChange={(e) => update(p.id, { label: e.target.value })}
                    placeholder="Caption (optional)"
                    className="min-w-0 flex-1 border-b border-transparent bg-transparent text-[14px] text-[#AAA] outline-none placeholder:text-[#777] focus:border-[#555]"
                  />
                  <button type="button" onClick={() => remove(p.id)} className={cn(quietButton, "text-[13px]")}>
                    Remove
                  </button>
                </div>
              </figure>
            ) : (
              <div key={p.id} className="mt-[18px] flex items-baseline gap-[14px] text-[18px]">
                <span className="min-w-0 flex-1 truncate text-white">{p.label}</span>
                <span className="text-[14px] text-[#888]">Download</span>
                <button type="button" onClick={() => remove(p.id)} className={cn(quietButton, "text-[13px]")}>
                  Remove
                </button>
              </div>
            ),
          )}
        </div>

        <div className="mt-[14px] flex flex-wrap items-baseline gap-x-[14px] gap-y-2 text-[14px]">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={!!uploading} className={quietButton}>
            {uploading ? `Attaching ${uploading}…` : "Attach image or file"}
          </button>
          <span className="text-[#777]">Placed where the cursor is. Up to 4.5 MB each.</span>
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => attach(e.target.files)} />
        </div>
        {uploadError ? (
          <p aria-live="polite" className="mt-[10px] text-[14px] text-white">
            {uploadError}
          </p>
        ) : null}
      </div>

      <p className="mt-[14px] text-[14px] text-[#AAA]">{note}</p>
      {state.error ? (
        <p aria-live="polite" className="mt-[14px] text-[14px] text-white">
          {state.error}
        </p>
      ) : null}
      <div className="mt-[30px] flex items-baseline gap-[28px] text-[17px]">
        <button
          type="submit"
          disabled={pending || !!uploading}
          className="cursor-pointer text-white underline-offset-[5px] decoration-1 hover:underline disabled:cursor-wait disabled:text-[#999]"
        >
          {pending ? pendingLabel : submitLabel}
        </button>
        <Link href={cancelHref} className="text-[#999] underline-offset-[5px] decoration-1 hover:text-white hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
