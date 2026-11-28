"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Same dress as the contact form's fields.
export const fieldClass =
  "w-full border border-rule bg-paper px-3.5 py-3 font-mono text-sm text-ink transition-colors placeholder:text-ink-faint focus:border-accent-deep";

export const labelClass = "kicker block !text-[10px]";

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
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        {aside}
      </div>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(fieldClass, error && "border-accent", className)}
        {...input}
      />
      {error ? (
        <p id={errorId} className="mt-2 font-mono text-[12px] text-ink">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p
          id={hintId}
          className="mt-2 font-mono text-[11.5px] leading-relaxed text-ink-faint"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
