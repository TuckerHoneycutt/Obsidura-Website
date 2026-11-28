"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { StatefulButton } from "@/components/ui/stateful-button";
import { cn } from "@/lib/utils";
import { primaryButtonClass, secondaryButtonClass } from "./styles";

/**
 * Submit button for a Server Action form (Subscribe, Manage billing). The
 * actions redirect off-site to Stripe, which takes a beat, so the button
 * shows it's working instead of inviting a second click.
 */
export function FormButton({
  variant = "primary",
  pendingLabel,
  className,
  children,
}: {
  variant?: "primary" | "secondary" | "bare";
  pendingLabel: string;
  className?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <StatefulButton
      type="submit"
      pending={pending}
      className={cn(
        "cursor-pointer",
        variant === "primary" ? primaryButtonClass : variant === "secondary" ? secondaryButtonClass : null,
        className
      )}
    >
      {pending ? pendingLabel : children}
    </StatefulButton>
  );
}
