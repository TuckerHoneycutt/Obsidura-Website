"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Plain sans and rounded, like the pricing card the auth screens are set to match.
export const fieldClass =
  "block w-full rounded-md border border-rule bg-paper px-3 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink";

export const labelClass = "block text-[13px] font-medium text-ink";

/**
 * Label, input, optional hint and error, wired together for assistive tech:
 * the hint and error are both read with the field, and the field reports
 * itself invalid while its error is showing.
 */
export function Field({
  label,
  name,
  error,
  hint,
  aside,
  className,
  ...input
}: {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  // Sits opposite the label, e.g. "Forgot password?"
  aside?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "name" | "id">) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        {aside}
      </div>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(fieldClass, error && "border-gilt", className)}
        {...input}
      />
      {error ? (
        <p id={errorId} className="mt-1.5 text-[13px] text-ink">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p
          id={hintId}
          className="mt-1.5 text-[13px] leading-relaxed text-ink-mute"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
