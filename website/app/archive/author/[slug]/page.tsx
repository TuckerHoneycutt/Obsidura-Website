import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntryList } from "@/components/archive/entries";
import { ArchiveShell } from "@/components/archive/shell";
import { getAuthor } from "@/lib/archive/authors";
import { listEntries } from "@/lib/archive/data";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase } from "@/lib/archive/paths";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const author = getAuthor((await params).slug);
  return author ? { title: author.label, alternates: { canonical: `/author/${author.slug}` } } : {};
}

export default async function AuthorPage({ params }: { params: Params }) {
  const author = getAuthor((await params).slug);
  if (!author) notFound();
  const [entries, owner, base] = await Promise.all([listEntries(author.slug), currentAuthor(), archiveBase()]);
  const n = entries.length;
  return (
    <ArchiveShell
      base={base}
      active={author.slug}
      owner={!!owner}
      label={author.label}
      aside={`${n} ${n === 1 ? "Entry" : "Entries"}`}
    >
      <EntryList entries={entries} base={base} empty={`No writings from ${author.label} yet.`} />
    </ArchiveShell>
  );
}
