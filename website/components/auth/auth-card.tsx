import type { ReactNode } from "react";
import { FramePanel } from "@/components/ui/frame-panel";
import { MeanderMark } from "@/components/ui/meander-mark";

/**
 * The one shell every auth screen shares: a single framed card centered on
 * the paper, a mono kicker naming where you are, one heading, and a quiet
 * line of help beneath the card.
 */
export function AuthCard({
  kicker,
  title,
  description,
  footer,
  children,
}: {
  kicker: string;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main
      id="content"
      tabIndex={-1}
      className="flex flex-1 justify-center px-5 pt-12 pb-20 sm:items-center sm:pt-20 sm:pb-24"
    >
      <div className="w-full max-w-[26.5rem]">
        <FramePanel
          interactive={false}
          className="bg-paper-warm/40 px-6 py-9 sm:px-10 sm:py-11"
        >
          <p className="kicker flex items-center gap-2.5">
            <MeanderMark size={10} />
            {kicker}
          </p>
          <h1 className="font-display mt-5 text-[2.25rem] leading-[1.05] font-light tracking-tight sm:text-[2.5rem]">
            {title}
          </h1>
          {description ? (
            <div className="body-copy-sm mt-3 text-ink-mute">{description}</div>
          ) : null}
          <div className="mt-8">{children}</div>
        </FramePanel>
        {footer ? (
          <p className="mt-7 text-center font-mono text-[12px] leading-relaxed text-ink-mute">
            {footer}
          </p>
        ) : null}
      </div>
    </main>
  );
}

/** The quiet in-copy link used under and inside the auth cards. */
export const authLinkClass =
  "link-sweep text-ink transition-colors hover:text-ink-soft";
