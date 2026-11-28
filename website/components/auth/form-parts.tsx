"use client";

import type { ReactNode } from "react";
import { StatefulButton } from "@/components/ui/stateful-button";
import { cn } from "@/lib/utils";

/** The card's one primary action, full width. */
export function SubmitButton({
  pending,
  children,
  pendingLabel,
}: {
  pending: boolean;
  children: ReactNode;
  pendingLabel: string;
}) {
  return (
    <StatefulButton
      type="submit"
      pending={pending}
      // The pricing card's button: full width, plain case.
      className="w-full cursor-pointer rounded-md bg-accent px-6 py-2.5 text-[14px] font-semibold text-paper transition-colors hover:bg-ink-soft disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? pendingLabel : children}
    </StatefulButton>
  );
}

/**
 * A form-level message: errors that don't belong to one field, or a notice.
 * Errors interrupt (role="alert"); notices wait their turn.
 */
export function FormMessage({
  tone,
  children,
  className,
}: {
  tone: "error" | "notice";
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md px-3.5 py-2.5 text-[13px] leading-relaxed",
        tone === "error"
          ? "bg-gilt-glow text-ink shadow-[inset_0_0_0_1px_var(--gilt)]"
          : "bg-paper text-ink-soft",
        className
      )}
    >
      {children}
    </p>
  );
}
