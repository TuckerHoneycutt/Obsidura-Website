"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { JournalFormState } from "@/lib/journal/actions";
import { CATEGORIES } from "@/lib/journal/categories";
import { journalButtonClass, journalButtonLineClass } from "./parts";

const fieldClass =
  "w-full border border-rule bg-paper px-3.5 py-3 text-ink transition-colors placeholder:text-ink-faint focus:border-accent-deep";
const labelClass = "kicker mb-2 block !text-[10px]";

/** Write or edit an entry: a title and plain text (blank lines start paragraphs). */
export function EntryForm({
  action,
  slug,
  defaults,
  submitLabel,
  cancelHref,
}: {
  action: (prev: JournalFormState, form: FormData) => Promise<JournalFormState>;
  slug?: string;
  defaults?: { title: string; body: string; category: string };
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-7">
      {slug ? <input type="hidden" name="slug" value={slug} /> : null}
      {state.error ? (
        <p role="alert" className="border-l border-accent px-3.5 py-1 font-mono text-[12px] text-ink">
          {state.error}
        </p>
      ) : null}
      <div>
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={200}
          defaultValue={state.title ?? defaults?.title}
          className={`${fieldClass} font-display text-[1.5rem] font-light`}
        />
      </div>
      <div>
        <label htmlFor="category" className={labelClass}>
          Category
        </label>
        <select
          id="category"
          name="category"
          required
          defaultValue={state.category ?? defaults?.category ?? "notes"}
          className={`${fieldClass} font-mono text-sm`}
        >
          {CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="body" className={labelClass}>
          Entry
        </label>
        <textarea
          id="body"
          name="body"
          required
          rows={16}
          defaultValue={state.body ?? defaults?.body}
          className={`${fieldClass} body-copy min-h-[20rem] resize-y`}
        />
        <p className="mt-2 font-mono text-[11.5px] text-ink-faint">Leave a blank line between paragraphs.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={`${journalButtonClass} cursor-pointer`}>
          {pending ? "Saving..." : submitLabel}
        </button>
        <Link href={cancelHref} className={journalButtonLineClass}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
