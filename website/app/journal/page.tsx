import type { Metadata } from "next";
import Link from "next/link";
import { JournalBoard, JournalShell, journalButtonClass } from "@/components/journal/parts";
import { getCategory } from "@/lib/journal/categories";
import { listEntries } from "@/lib/journal/data";
import { currentAuthor } from "@/lib/journal/owners";

export const metadata: Metadata = {
  title: "Journal - Obsidura",
  description: "Entries from the people building Obsidura, newest first.",
  alternates: { canonical: "/journal" },
};

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const raw = (await searchParams).category;
  const category = getCategory(Array.isArray(raw) ? raw[0] : raw)?.slug;
  const [entries, author] = await Promise.all([listEntries(), currentAuthor()]);
  return (
    <JournalShell
      kicker="journal"
      title="Journal"
      lede="Entries from the people building Obsidura, newest first."
      wide
      actions={
        author ? (
          <Link href="/journal/new" className={journalButtonClass}>
            New entry
          </Link>
        ) : null
      }
    >
      <JournalBoard entries={entries} category={category} />
    </JournalShell>
  );
}
