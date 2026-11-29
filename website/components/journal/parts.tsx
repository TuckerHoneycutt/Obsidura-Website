import Link from "next/link";
import type { ReactNode } from "react";
import { AUTHORS, authorLabel, getAuthor } from "@/lib/journal/authors";
import { CATEGORIES, getCategory } from "@/lib/journal/categories";
import type { JournalEntry } from "@/lib/journal/data";
import { cn } from "@/lib/utils";

const dayFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: "America/Chicago" });
const keyFormat = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Chicago" });
const railDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });
const railYear = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "America/Chicago" });
/** YYYY-MM-DD in the journal's time zone: the day an entry belongs to, and its anchor. */
const dayKey = (d: Date) => keyFormat.format(d);
export const formatDay = (d: Date) => dayFormat.format(d);
export const formatTime = (d: Date) => timeFormat.format(d);

export const journalButtonClass =
  "kicker inline-flex items-center justify-center bg-accent px-5 py-3 !text-paper transition-colors hover:bg-ink-soft disabled:cursor-wait disabled:opacity-60";
export const journalButtonLineClass =
  "kicker inline-flex items-center justify-center border border-rule px-5 py-3 text-ink transition-colors hover:border-accent-deep";

/** The page frame every journal page shares: kicker, serif title, optional lede and actions. */
export function JournalShell({
  kicker,
  title,
  lede,
  actions,
  wide = false,
  children,
}: {
  kicker: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  // The board (timeline, entries, categories) needs the full width; single entries read better narrow.
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main id="content" tabIndex={-1} className="flex-1">
      <section className={cn("mx-auto px-5 pt-16 pb-20 lg:pt-24 lg:pb-28", wide ? "max-w-6xl" : "max-w-3xl")}>
        <p className="kicker mb-6 text-accent">{kicker}</p>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-display text-[clamp(2.2rem,4.8vw,3.5rem)] leading-[1.04] font-light tracking-tight">
            {title}
          </h1>
          {actions ? <div className="flex shrink-0 gap-3">{actions}</div> : null}
        </div>
        {lede ? <div className="lede-copy mt-6 max-w-xl">{lede}</div> : null}
        <div className="mt-12">{children}</div>
      </section>
    </main>
  );
}

type Day = { key: string; label: string; date: Date; entries: JournalEntry[] };

function byDay(entries: JournalEntry[]): Day[] {
  const days: Day[] = [];
  for (const entry of entries) {
    const key = dayKey(entry.publishedAt);
    const last = days.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else days.push({ key, label: formatDay(entry.publishedAt), date: entry.publishedAt, entries: [entry] });
  }
  return days;
}

/**
 * The journal board. Across the top, tabs for each creator; down the left, the timeline of days with entries
 * (newest first); in the middle, the entries; down the right, categories with counts. Creator and category
 * combine: /journal/tucker?category=product.
 */
export function JournalBoard({
  entries,
  author,
  category,
}: {
  // Already narrowed to `author` when one is set; the category filter is applied here so its counts stay whole.
  entries: JournalEntry[];
  author?: string;
  category?: string;
}) {
  const base = author ? `/journal/${author}` : "/journal";
  const shown = category ? entries.filter((e) => e.category === category) : entries;
  const days = byDay(shown);
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  const categoryHref = (slug?: string) => (slug ? `${base}?category=${slug}` : base);

  const categoryLinks = [{ slug: undefined as string | undefined, label: "All", count: entries.length }].concat(
    CATEGORIES.map((c) => ({ slug: c.slug as string | undefined, label: c.label, count: counts.get(c.slug) ?? 0 })),
  );

  return (
    <div>
      <CreatorTabs current={author} category={category} />

      {/* Phones: categories as a row under the tabs (the side columns need the width). */}
      <nav aria-label="Categories" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 lg:hidden">
        {categoryLinks.map((c) => (
          <Link
            key={c.label}
            href={categoryHref(c.slug)}
            aria-current={c.slug === category ? "page" : undefined}
            className={cn("kicker transition-colors hover:text-ink", c.slug === category ? "!text-ink" : "")}
          >
            {c.label} <span className="text-ink-faint">{c.count}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-10 grid gap-10 lg:grid-cols-[8.5rem_minmax(0,1fr)_11rem] lg:gap-12">
        {/* The timeline: every day with an entry, newest first, years marked where they change. */}
        <aside aria-label="Timeline" className="hidden lg:block">
          <div className="sticky top-28">
            <p className="kicker mb-4">Timeline</p>
            <ol className="relative border-l border-rule">
              {days.map((d, i) => {
                const year = railYear.format(d.date);
                const newYear = i === 0 || railYear.format(days[i - 1].date) !== year;
                return (
                  <li key={d.key}>
                    {newYear ? <p className="kicker -ml-px border-l border-accent pt-3 pb-1 pl-4 !text-ink-soft">{year}</p> : null}
                    <a
                      href={`#day-${d.key}`}
                      className="group relative flex items-center gap-3 py-1.5 pl-4 font-mono text-[12px] text-ink-mute transition-colors hover:text-ink"
                    >
                      <span
                        aria-hidden
                        className="absolute -left-[3.5px] size-1.5 rounded-full bg-ink-faint transition-colors group-hover:bg-ink"
                      />
                      {railDay.format(d.date)}
                      <span className="text-ink-faint">{d.entries.length > 1 ? `×${d.entries.length}` : ""}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <div className="min-w-0">
          {days.length ? (
            days.map((d) => (
              <section key={d.key} id={`day-${d.key}`} aria-label={d.label} className="scroll-mt-28 border-b border-rule pb-8 not-first:pt-8 last:border-b-0">
                <h2 className="kicker mb-5">{d.label}</h2>
                <ul className="flex flex-col gap-7">
                  {d.entries.map((e) => (
                    <EntryItem key={e.id} entry={e} showAuthor={!author} />
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <p className="body-copy text-ink-mute">No entries yet.</p>
          )}
        </div>

        <aside aria-label="Categories" className="hidden lg:block">
          <div className="sticky top-28">
            <p className="kicker mb-4">Categories</p>
            <ul className="flex flex-col border-l border-rule">
              {categoryLinks.map((c) => {
                const active = c.slug === category;
                return (
                  <li key={c.label}>
                    <Link
                      href={categoryHref(c.slug)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "-ml-px flex items-baseline justify-between gap-3 border-l py-1.5 pl-4 font-mono text-[12px] transition-colors hover:text-ink",
                        active ? "border-accent text-ink" : "border-transparent text-ink-mute"
                      )}
                    >
                      {c.label}
                      <span className="text-ink-faint">{c.count}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** All · each creator, as tabs across the top. Keeps the chosen category. */
function CreatorTabs({ current, category }: { current?: string; category?: string }) {
  const q = category ? `?category=${category}` : "";
  const items = [{ href: `/journal${q}`, label: "All", active: !current }].concat(
    AUTHORS.map((a) => ({ href: `/journal/${a.slug}${q}`, label: authorLabel(a), active: current === a.slug })),
  );
  return (
    // Phones: a 2×2 grid, each tab with its own rule, so all four fit without wrapping or scrolling.
    // Wider: one row on a shared rule.
    <nav aria-label="Creators" className="grid grid-cols-2 gap-x-6 sm:flex sm:gap-x-8 sm:border-b sm:border-rule">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "kicker shrink-0 border-b py-3 whitespace-nowrap transition-colors hover:text-ink max-sm:text-[10px] max-sm:tracking-[0.18em] sm:-mb-px",
            item.active ? "border-accent !text-ink" : "border-rule sm:border-transparent"
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function EntryItem({ entry: e, showAuthor }: { entry: JournalEntry; showAuthor: boolean }) {
  const author = getAuthor(e.author);
  const cat = getCategory(e.category);
  return (
    <li>
      <Link href={`/journal/${e.author}/${e.slug}`} className="group block">
        <p className="font-mono text-[12px] text-ink-mute">
          {[cat?.label, showAuthor && author ? authorLabel(author) : null, formatTime(e.publishedAt)].filter(Boolean).join(" · ")}
        </p>
        <h3 className="font-display mt-1 text-[1.75rem] leading-snug font-light tracking-tight transition-colors group-hover:text-ink-soft">
          {e.title}
        </h3>
        <p className="body-copy mt-2 line-clamp-3">{excerpt(e.body)}</p>
      </Link>
    </li>
  );
}

function excerpt(body: string): string {
  const first = body.split(/\n\s*\n/)[0] ?? "";
  return first.length > 280 ? `${first.slice(0, 277).trimEnd()}…` : first;
}

/** Plain text: blank lines start paragraphs, single line breaks stay. */
export function EntryBody({ body }: { body: string }) {
  return (
    <div className="flex flex-col gap-5">
      {body.split(/\n\s*\n/).map((para, i) => (
        <p key={i} className="body-copy whitespace-pre-line">
          {para}
        </p>
      ))}
    </div>
  );
}
