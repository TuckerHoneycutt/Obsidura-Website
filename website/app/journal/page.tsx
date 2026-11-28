import type { Metadata } from "next";
import Link from "next/link";
import { AuthorFilter, EntryList, JournalShell, journalButtonClass } from "@/components/journal/parts";
import { listEntries } from "@/lib/journal/data";
import { currentAuthor } from "@/lib/journal/owners";

export const metadata: Metadata = {
  title: "Journal - Obsidura",
  description: "Entries from the people building Obsidura, newest first.",
  alternates: { canonical: "/journal" },
};

export default async function JournalPage() {
  const [entries, author] = await Promise.all([listEntries(), currentAuthor()]);
  return (
    <JournalShell
      kicker="journal"
      title="Journal"
      lede="Entries from the people building Obsidura, newest first."
      actions={
        author ? (
          <Link href="/journal/new" className={journalButtonClass}>
            New entry
          </Link>
        ) : null
      }
    >
      <AuthorFilter />
      <EntryList entries={entries} />
    </JournalShell>
  );
}
