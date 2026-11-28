"use client";

import type { FormEvent } from "react";
import { Field } from "./field";

/** The 6-digit emailed code: numeric keypad on phones, autofill from the message. */
export function CodeField({ error }: { error?: string }) {
  return (
    <Field
      label="6-digit code"
      name="code"
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      title="The 6 digits from the email"
      minLength={6}
      required
      // The step just appeared because of the previous submit; take the
      // person straight to the one thing it asks for.
      autoFocus
      spellCheck={false}
      error={error}
      // Pasted codes often carry spaces or a dash.
      onInput={(e: FormEvent<HTMLInputElement>) => {
        const el = e.currentTarget;
        const digits = el.value.replace(/\D/g, "").slice(0, 6);
        if (digits !== el.value) el.value = digits;
      }}
      className="py-3.5 text-center text-xl tracking-[0.5em] indent-[0.5em]"
    />
  );
}
