import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryForm } from "@/components/archive/entry-form";
import { ArchiveShell } from "@/components/archive/shell";
import { createEntryAction } from "@/lib/archive/actions";
import { requireUser } from "@/lib/auth/session";
import { authorFor } from "@/lib/archive/owners";
import { archiveBase, archivePath } from "@/lib/archive/paths";

export const metadata: Metadata = { title: "New entry", robots: { index: false } };

export default async function NewEntryPage() {
  const base = await archiveBase();
  const author = authorFor(await requireUser(archivePath(base, "/new")));
  if (!author) redirect(archivePath(base));

  return (
    <ArchiveShell base={base} active="new" owner label="New entry">
      <EntryForm
        action={createEntryAction}
        initial={{ title: "", body: "" }}
        cancelHref={archivePath(base)}
        submitLabel="Publish"
        pendingLabel="Publishing…"
        note={`Published as ${author.label}. The number and time are added when you publish.`}
      />
    </ArchiveShell>
  );
}
