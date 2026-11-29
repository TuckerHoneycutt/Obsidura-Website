"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { EntryBody, pictures } from "@/components/archive/body";
import type { EntryFormState } from "@/lib/archive/actions";
import { cn } from "@/lib/utils";

const fieldClass = "w-full border-b border-[#555] bg-transparent text-white outline-none placeholder:text-[#777] focus:border-[#999]";
const tabClass = (active: boolean) =>
  cn("cursor-pointer underline-offset-[5px] decoration-1 hover:underline", active ? "text-white underline" : "text-[#999] hover:text-white");
const quietButton = "cursor-pointer text-[#999] underline-offset-[5px] decoration-1 hover:text-white hover:underline disabled:cursor-wait";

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
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Preview shows the entry as readers will see it, pictures and all. The fields stay in the form underneath.
  const [preview, setPreview] = useState<{ title: string; body: string } | null>(null);
  // The text as typed, so the pictures in it can be shown as thumbnails under the box.
  const [draft, setDraft] = useState(initial.body);
  const attached = pictures(draft);
  const titleRef = useRef<HTMLInputElement>(null);

  function showPreview() {
    setPreview({ title: titleRef.current?.value.trim() ?? "", body: bodyRef.current?.value ?? "" });
  }

  /** Puts a line into the text at the cursor, as its own paragraph. */
  function insertBlock(line: string) {
    const el = bodyRef.current;
    if (!el) return;
    const at = el.selectionStart ?? el.value.length;
    const before = el.value.slice(0, at).replace(/\s*$/, "");
    const after = el.value.slice(at).replace(/^\s*/, "");
    const head = before ? `${before}\n\n` : "";
    el.value = `${head}${line}${after ? `\n\n${after}` : "\n\n"}`;
    const cursor = head.length + line.length + 2;
    el.focus();
    el.setSelectionRange(cursor, cursor);
    setDraft(el.value);
  }

  async function attach(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    for (const original of Array.from(files)) {
      setUploading(original.name);
      try {
        const file = await shrink(original);
        const body = new FormData();
        body.set("file", file);
        const response = await fetch("/api/archive/upload", { method: "POST", body });
        const result = (await response.json().catch(() => ({}))) as { url?: string; name?: string; image?: boolean; error?: string };
        if (!response.ok || !result.url) {
          setUploadError(result.error ?? `Couldn't attach ${original.name}. Try again.`);
          break;
        }
        // Pictures: the text in brackets is the caption (and the description for screen readers).
        const label = original.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "");
        insertBlock(result.image ? `![${label}](${result.url})` : `[${original.name.replace(/[[\]]/g, "")}](${result.url})`);
      } catch {
        setUploadError(`Couldn't attach ${original.name}. Check the connection and try again.`);
        break;
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <form action={formAction} className="max-w-[620px]">
      {entryKey ? <input type="hidden" name="key" value={entryKey} /> : null}
      {/* Write / Preview */}
      <div role="tablist" aria-label="Editor" className="mb-[26px] flex gap-[22px] text-[14px]">
        <button type="button" role="tab" aria-selected={!preview} onClick={() => setPreview(null)} className={tabClass(!preview)}>
          Write
        </button>
        <button type="button" role="tab" aria-selected={!!preview} onClick={showPreview} className={tabClass(!!preview)}>
          Preview
        </button>
      </div>

      {preview ? (
        <div className="min-h-[18rem]">
          <h2 className="text-[32px] leading-[1.05] text-white">{preview.title || "Untitled"}</h2>
          <div className="mt-[30px] border-t border-[#292929] pt-[30px]">
            {preview.body.trim() ? (
              <EntryBody body={preview.body} />
            ) : (
              <p className="text-[18px] text-[#777]">Nothing written yet.</p>
            )}
          </div>
        </div>
      ) : null}

      {/* Hidden, not removed, while previewing: the form still sends what was written. */}
      <div className={preview ? "hidden" : undefined}>
      <label htmlFor="entry-title" className="sr-only">
        Title
      </label>
      <input
        ref={titleRef}
        id="entry-title"
        name="title"
        required
        maxLength={200}
        defaultValue={state.title}
        placeholder="Title"
        className={`${fieldClass} pb-[10px] text-[32px] leading-[1.05]`}
      />
      <label htmlFor="entry-body" className="sr-only">
        Entry
      </label>
      <textarea
        ref={bodyRef}
        id="entry-body"
        name="body"
        required
        rows={16}
        defaultValue={state.body}
        onInput={(e) => setDraft(e.currentTarget.value)}
        placeholder="Write the entry. Leave a blank line between paragraphs."
        className={`${fieldClass} mt-[30px] min-h-[18rem] resize-y py-[6px] text-[18px] leading-[1.5]`}
      />

      <div className="mt-[14px] flex flex-wrap items-baseline gap-x-[14px] gap-y-2 text-[14px]">
        <button type="button" onClick={() => fileRef.current?.click()} disabled={!!uploading} className={quietButton}>
          {uploading ? `Attaching ${uploading}…` : "Attach image or file"}
        </button>
        <span className="text-[#777]">Images appear in the entry; other files are offered as downloads. Up to 4.5 MB each.</span>
        <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => attach(e.target.files)} />
      </div>
      </div>
      {/* The pictures in the text, as they'll look: removing the line removes the thumbnail. */}
      {attached.length ? (
        <ul aria-label="Attached pictures" className="mt-[18px] flex flex-wrap gap-[12px]">
          {attached.map((p) => (
            <li key={p.url} className="w-[132px]">
              {/* eslint-disable-next-line @next/next/no-img-element -- the author's own upload */}
              <img src={p.url} alt={p.label} className="aspect-[3/2] w-full border border-[#292929] object-cover" />
              <p className="mt-[6px] truncate text-[12px] text-[#888]">{p.label || "No caption"}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {uploadError ? (
        <p aria-live="polite" className="mt-[10px] text-[14px] text-white">
          {uploadError}
        </p>
      ) : null}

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
