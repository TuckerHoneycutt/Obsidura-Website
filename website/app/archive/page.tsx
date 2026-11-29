import type { Metadata } from "next";
import { EntryList } from "@/components/archive/entries";
import { ArchiveShell } from "@/components/archive/shell";
import { listEntries } from "@/lib/archive/data";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase } from "@/lib/archive/paths";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function ArchivePage() {
  const [entries, owner, base] = await Promise.all([listEntries(), currentAuthor(), archiveBase()]);
  return (
    <ArchiveShell
      base={base}
      active="all"
      owner={!!owner}
      label="Writings"
    >
      <EntryList entries={entries} base={base} empty="No writings yet." />
    </ArchiveShell>
  );
}
