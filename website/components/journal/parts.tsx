import Link from "next/link";
import type { ReactNode } from "react";
import { AUTHORS, authorLabel, getAuthor } from "@/lib/journal/authors";
import type { JournalEntry } from "@/lib/journal/data";
import { cn } from "@/lib/utils";

const dayFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: "America/Chicago" });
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
  children,
}: {
  kicker: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main id="content" tabIndex={-1} className="flex-1">
      <section className="mx-auto max-w-3xl px-5 pt-16 pb-20 lg:pt-24 lg:pb-28">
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

/** All · each author: the journal's sections. */
export function AuthorFilter({ current }: { current?: string }) {
  const items = [{ href: "/journal", label: "All", active: !current }].concat(
    AUTHORS.map((a) => ({ href: `/journal/${a.slug}`, label: authorLabel(a), active: current === a.slug })),
  );
  return (
    <nav aria-label="Journal sections" className="flex flex-wrap gap-x-6 gap-y-3 border-b border-rule pb-4">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn("kicker link-sweep transition-colors hover:text-ink", item.active ? "!text-ink" : "")}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** Entries newest first, grouped under the day they were published. */
export function EntryList({ entries, showAuthor = true }: { entries: JournalEntry[]; showAuthor?: boolean }) {
  if (!entries.length) {
    return <p className="body-copy py-10 text-ink-mute">No entries yet.</p>;
  }
  const days: { day: string; entries: JournalEntry[] }[] = [];
  for (const entry of entries) {
    const day = formatDay(entry.publishedAt);
    const last = days.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return (
    <div className="flex flex-col">
      {days.map(({ day, entries: list }) => (
        <section key={day} aria-label={day} className="border-b border-rule py-8 last:border-b-0">
          <h2 className="kicker mb-5">{day}</h2>
          <ul className="flex flex-col gap-7">
            {list.map((e) => {
              const author = getAuthor(e.author);
              return (
                <li key={e.id}>
                  <Link href={`/journal/${e.author}/${e.slug}`} className="group block">
                    <h3 className="font-display text-[1.75rem] leading-snug font-light tracking-tight transition-colors group-hover:text-ink-soft">
                      {e.title}
                    </h3>
                    <p className="mt-1 font-mono text-[12px] text-ink-mute">
                      {showAuthor && author ? `${authorLabel(author)} · ` : ""}
                      {formatTime(e.publishedAt)}
                    </p>
                    <p className="body-copy mt-3 line-clamp-3">{excerpt(e.body)}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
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
