import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JournalBoard, JournalShell, journalButtonClass } from "@/components/journal/parts";
import { getCategory } from "@/lib/journal/categories";
import { authorLabel, getAuthor } from "@/lib/journal/authors";
import { listEntries } from "@/lib/journal/data";
import { currentAuthor } from "@/lib/journal/owners";

type Params = Promise<{ author: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const author = getAuthor((await params).author);
  return author
    ? { title: `${authorLabel(author)} - Journal - Obsidura`, alternates: { canonical: `/journal/${author.slug}` } }
    : {};
}

/** One author's section: their entries, newest first. */
export default async function AuthorJournalPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const author = getAuthor((await params).author);
  const raw = (await searchParams).category;
  const category = getCategory(Array.isArray(raw) ? raw[0] : raw)?.slug;
  if (!author) notFound();
  const [entries, viewer] = await Promise.all([listEntries(author.slug), currentAuthor()]);
  return (
    <JournalShell
      kicker={
        <>
          <Link href="/journal" className="link-sweep hover:text-ink">
            journal
          </Link>{" "}
          &mdash; {author.role}
        </>
      }
      title={authorLabel(author)}
      wide
      actions={
        viewer?.slug === author.slug ? (
          <Link href="/journal/new" className={journalButtonClass}>
            New entry
          </Link>
        ) : null
      }
    >
      <JournalBoard entries={entries} author={author.slug} category={category} />
    </JournalShell>
  );
}
