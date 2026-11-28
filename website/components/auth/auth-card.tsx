import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo-mark";
import { cn } from "@/lib/utils";

// Set like the pricing card (app/pricing/page.tsx): plain sans, a rounded warm card, the logo in a circle.
const inter = Inter({ subsets: ["latin"], display: "swap" });

/**
 * The one shell every auth screen shares, matching the pricing card. One column by default; with `aside`, the
 * pricing page's split: the aside (e.g. the plan) on the left, the form on the right.
 */
export function AuthCard({
  title,
  description,
  footer,
  aside,
  children,
}: {
  // Kept for callers; the card no longer shows a kicker, like the pricing card.
  kicker?: string;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const heading = (
    <div>
      {aside ? null : <Logo />}
      <h1 className={cn("text-[20px] leading-snug font-semibold text-ink", !aside && "mt-3")}>{title}</h1>
      {description ? <div className="mt-2 text-[14px] leading-relaxed text-ink-soft">{description}</div> : null}
    </div>
  );

  return (
    <main
      id="content"
      tabIndex={-1}
      // The site's page rhythm, and at least a screen tall so the footer doesn't peek up (as on /pricing).
      className="flex min-h-[calc(100svh-4.75rem)] flex-1 justify-center px-5 pt-16 pb-20 lg:pt-24 lg:pb-28"
    >
      <div className={cn("w-full", aside ? "max-w-[58rem]" : "max-w-[28rem]")}>
        <div
          className={cn(
            inter.className,
            "overflow-hidden rounded-lg border border-rule bg-paper-warm",
            aside && "grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)]"
          )}
        >
          {aside ? (
            <section className="flex flex-col gap-8 border-b border-rule p-6 sm:p-8 lg:border-r lg:border-b-0">
              {aside}
            </section>
          ) : null}
          <div className="min-w-0 p-6 sm:p-8">
            {heading}
            <div className="mt-6">{children}</div>
          </div>
        </div>
        {footer ? (
          <p className={cn(inter.className, "mt-6 text-center text-[14px] text-ink-mute")}>{footer}</p>
        ) : null}
      </div>
    </main>
  );
}

/** The logo in a circle, as on the pricing card. */
export function Logo() {
  return (
    <span className="flex size-8 items-center justify-center rounded-full bg-ink">
      <LogoMark size={20} className="invert" />
    </span>
  );
}

/** The quiet in-copy link used under and inside the auth cards. */
export const authLinkClass = "link-sweep text-ink transition-colors hover:text-ink-soft";

/** A plain link in the card's sans, as on the pricing card ("Already have an account? Log in"). */
export const cardLinkClass = "text-ink underline-offset-4 hover:underline";
