"use client";

import { motion } from "motion/react";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { BOOKING_URL } from "@/lib/booking";

const rise = (delay: number) => ({
  // Out of fog: transparent and blurred, clearing over 0.75s, no movement (owner, 2026-11-28).
  initial: { opacity: 0, filter: "blur(10px)" },
  animate: { opacity: 1, filter: "blur(0px)" },
  transition: { duration: 0.75, ease: "easeOut" as const, delay },
});

/**
 * The first screen is only the claim and one way in, with a cue down to
 * the points and the film. It fills the screen under the nav (the nav is
 * 4rem on phones, 4.8125rem from md up).
 */
/** `headlineColor` overrides the headline's gray (for the /version1 and /version2 color comparisons). */
export function Lead({ next, headlineColor }: { next: string; headlineColor?: string }) {
  return (
    <section className="relative overflow-clip">
      <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col items-center justify-center px-5 text-center md:min-h-[calc(100svh-4.8125rem)]">
        <motion.h1
          {...rise(0)}
          className="font-display text-[clamp(2.4rem,5.4vw,5.25rem)] leading-[1.02] font-light tracking-tight text-ink-mute"
          style={headlineColor ? { color: headlineColor } : undefined}
        >
          The Unified Lifecycle for Software
        </motion.h1>

        <motion.div {...rise(0.15)} className="mt-12">
          <HoverBorderGradient
            as="a"
            href={BOOKING_URL}
            duration={1.2}
            className="kicker px-6 py-3.5 !text-ink"
          >
            Book a demo
          </HoverBorderGradient>
        </motion.div>

        <motion.a
          {...rise(0.3)}
          href={next}
          className="kicker mt-14 flex flex-col items-center gap-3 text-ink-mute transition-colors hover:text-ink"
        >
          Scroll to discover
          <span aria-hidden className="animate-scroll-cue block h-8 w-px bg-current" />
        </motion.a>
      </div>
    </section>
  );
}
