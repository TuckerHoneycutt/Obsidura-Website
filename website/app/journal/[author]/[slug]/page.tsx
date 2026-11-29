import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  EntryBody,
  formatDay,
  formatTime,
  JournalShell,
  journalButtonLineClass,
} from "@/components/journal/parts";
import { deleteEntryAction } from "@/lib/journal/actions";
import { authorLabel, getAuthor } from "@/lib/journal/authors";
import { getCategory } from "@/lib/journal/categories";
import { getEntry } from "@/lib/journal/data";
import { currentAuthor } from "@/lib/journal/owners";

type Params = Promise<{ author: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { author, slug } = await params;
  const entry = getAuthor(author) ? await getEntry(author, slug) : null;
  return entry
    ? { title: `${entry.title} - Journal - Obsidura`, alternates: { canonical: `/journal/${author}/${slug}` } }
    : {};
}

export default async function EntryPage({ params }: { params: Params }) {
  const { author: authorSlug, slug } = await params;
  const author = getAuthor(authorSlug);
  if (!author) notFound();
  const [entry, viewer] = await Promise.all([getEntry(author.slug, slug), currentAuthor()]);
  if (!entry) notFound();
  const mine = viewer?.slug === author.slug;
  const edited = entry.updatedAt.getTime() - entry.publishedAt.getTime() > 60_000;

  return (
    <JournalShell
      kicker={
        <>
          <Link href="/journal" className="link-sweep hover:text-ink">
            journal
          </Link>{" "}
          &mdash;{" "}
          <Link href={`/journal/${author.slug}`} className="link-sweep hover:text-ink">
            {authorLabel(author)}
          </Link>
        </>
      }
      title={entry.title}
      lede={
        <span className="font-mono text-[12px] text-ink-mute">
          {getCategory(entry.category)?.label ?? "Notes"} · {formatDay(entry.publishedAt)} ·{" "}
          {formatTime(entry.publishedAt)}
          {edited ? ` · edited ${formatDay(entry.updatedAt)}` : ""}
        </span>
      }
      actions={
        mine ? (
          <>
            <Link href={`/journal/${author.slug}/${entry.slug}/edit`} className={journalButtonLineClass}>
              Edit
            </Link>
            <form action={deleteEntryAction}>
              <input type="hidden" name="slug" value={entry.slug} />
              <button type="submit" className={`${journalButtonLineClass} cursor-pointer`}>
                Delete
              </button>
            </form>
          </>
        ) : null
      }
    >
      <article className="border-t border-rule pt-10">
        <EntryBody body={entry.body} />
      </article>
    </JournalShell>
  );
}
