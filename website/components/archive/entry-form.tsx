"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { EntryFormState } from "@/lib/archive/actions";

const fieldClass = "w-full border-b border-[#555] bg-transparent text-white outline-none placeholder:text-[#777] focus:border-[#999]";

/** Writing or editing an entry: a title and the text. Number, author and time are added on publishing. */
export function EntryForm({
  action,
  number,
  initial,
  cancelHref,
  submitLabel,
  pendingLabel,
  note,
}: {
  action: (state: EntryFormState, form: FormData) => Promise<EntryFormState>;
  number?: number;
  initial: { title: string; body: string };
  cancelHref: string;
  submitLabel: string;
  pendingLabel: string;
  note: string;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  return (
    <form action={formAction} className="max-w-[620px]">
      {number ? <input type="hidden" name="number" value={number} /> : null}
      <label htmlFor="entry-title" className="sr-only">
        Title
      </label>
      <input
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
        id="entry-body"
        name="body"
        required
        rows={16}
        defaultValue={state.body}
        placeholder="Write the entry. Leave a blank line between paragraphs."
        className={`${fieldClass} mt-[30px] min-h-[18rem] resize-y py-[6px] text-[18px] leading-[1.5]`}
      />
      <p className="mt-[14px] text-[14px] text-[#AAA]">{note}</p>
      {state.error ? (
        <p aria-live="polite" className="mt-[14px] text-[14px] text-white">
          {state.error}
        </p>
      ) : null}
      <div className="mt-[30px] flex items-baseline gap-[28px] text-[17px]">
        <button
          type="submit"
          disabled={pending}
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
