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
      className="kicker w-full bg-accent px-6 py-3.5 !text-paper transition-colors hover:bg-ink-soft disabled:cursor-wait disabled:opacity-60"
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
        "border-l px-3.5 py-1 font-mono text-[12px] leading-relaxed",
        tone === "error"
          ? "border-accent text-ink"
          : "border-rule text-ink-mute",
        className
      )}
    >
      {children}
    </p>
  );
}
