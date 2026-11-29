import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EntryForm } from "@/components/archive/entry-form";
import { ArchiveShell } from "@/components/archive/shell";
import { updateEntryAction } from "@/lib/archive/actions";
import { getAuthor } from "@/lib/archive/authors";
import { getEntry, parseNumber } from "@/lib/archive/data";
import { formatNumber } from "@/lib/archive/format";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase, archivePath } from "@/lib/archive/paths";

export const metadata: Metadata = { title: "Edit entry", robots: { index: false } };

export default async function EditEntryPage({ params }: { params: Promise<{ number: string }> }) {
  const n = parseNumber((await params).number);
  const [entry, viewer, base] = await Promise.all([n ? getEntry(n) : null, currentAuthor(), archiveBase()]);
  if (!entry) notFound();
  const href = archivePath(base, `/${formatNumber(entry.number)}`);
  // Only the entry's own author edits it; the action checks again on saving.
  if (viewer?.slug !== entry.author) redirect(href);

  return (
    <ArchiveShell base={base} active={null} owner label={`Edit ${formatNumber(entry.number)}`}>
      <EntryForm
        action={updateEntryAction}
        number={entry.number}
        initial={{ title: entry.title, body: entry.body }}
        cancelHref={href}
        submitLabel="Save changes"
        pendingLabel="Saving…"
        note={`Stays ${formatNumber(entry.number)}, signed ${getAuthor(entry.author)?.label ?? "Obsidura"}, with its original date.`}
      />
    </ArchiveShell>
  );
}
