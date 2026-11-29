import type { Metadata } from "next";
import { EntryList } from "@/components/archive/entries";
import { ArchiveShell } from "@/components/archive/shell";
import { listEntries } from "@/lib/archive/data";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase } from "@/lib/archive/paths";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** "2026 — PRESENT": from the year of the first entry (this year while there are none). */
function span(years: number[]): string {
  return `${years.length ? Math.min(...years) : new Date().getFullYear()} — Present`;
}

export default async function ArchivePage() {
  const [entries, owner, base] = await Promise.all([listEntries(), currentAuthor(), archiveBase()]);
  return (
    <ArchiveShell
      base={base}
      active="all"
      owner={!!owner}
      label="Writings"
      aside={span(entries.map((e) => e.publishedAt.getFullYear()))}
    >
      <EntryList entries={entries} base={base} empty="No writings yet." />
    </ArchiveShell>
  );
}
