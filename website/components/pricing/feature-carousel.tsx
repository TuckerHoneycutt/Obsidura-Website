"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type Feature = { title: string; summary: string; detail: string };

function Arrow({ dir }: { dir: "prev" | "next" }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4" aria-hidden>
      <path d={dir === "prev" ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * What's included, one card at a time. The track is a native scroll-snap strip, so it swipes on touch and
 * scrolls with a trackpad; the arrows, dots and arrow keys move it too.
 */
export function FeatureCarousel({ features, heading }: { features: Feature[]; heading: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const headingId = useId();
  const last = features.length - 1;

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(last, i));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: target * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  }, [last]);

  // The current card follows the scroll position, whatever moved it.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const buttonClass =
    "flex size-8 cursor-pointer items-center justify-center rounded-full border border-rule text-ink-soft transition-colors hover:border-ink-mute hover:text-ink disabled:cursor-default disabled:opacity-35 disabled:hover:border-rule disabled:hover:text-ink-soft";

  return (
    <section
      aria-roledescription="carousel"
      aria-labelledby={headingId}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          go(index + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(index - 1);
        }
      }}
      className="flex h-full flex-col"
    >
      <div className="flex items-center gap-3">
        <h2 id={headingId} className="text-[16px] font-semibold text-ink">
          {heading}
        </h2>
        <span className="text-[16px] text-ink-mute tabular-nums" aria-live="polite">
          {index + 1} / {features.length}
        </span>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous" className={buttonClass}>
            <Arrow dir="prev" />
          </button>
          <button type="button" onClick={() => go(index + 1)} disabled={index === last} aria-label="Next" className={buttonClass}>
            <Arrow dir="next" />
          </button>
        </div>
      </div>

      <div
        ref={track}
        data-lenis-prevent
        className="mt-5 flex flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {features.map((f, i) => (
          <article
            key={f.title}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${features.length}: ${f.title}`}
            aria-hidden={i !== index}
            className="flex w-full shrink-0 snap-start flex-col rounded-md bg-rule p-6 sm:p-7"
          >
            <span className="text-[13px] text-ink-mute tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-auto pt-10 text-[22px] leading-tight font-semibold tracking-tight text-ink">{f.title}</h3>
            <p className="mt-2 text-[15px] leading-snug font-medium text-ink">{f.summary}</p>
            <p className="mt-3 max-w-[48ch] text-[14px] leading-relaxed text-ink-soft">{f.detail}</p>
          </article>
        ))}
      </div>

      <div className="mt-4 flex justify-center gap-1.5">
        {features.map((f, i) => (
          <button
            key={f.title}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show ${f.title}`}
            aria-current={i === index ? "true" : undefined}
            className="group flex h-6 cursor-pointer items-center px-1"
          >
            <span
              className={cn(
                "block h-1.5 rounded-full transition-all",
                i === index ? "w-5 bg-ink" : "w-1.5 bg-ink-faint group-hover:bg-ink-mute"
              )}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
