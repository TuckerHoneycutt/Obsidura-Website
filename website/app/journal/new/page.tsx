import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryForm } from "@/components/journal/entry-form";
import { JournalShell } from "@/components/journal/parts";
import { requireUser } from "@/lib/auth/session";
import { createEntryAction } from "@/lib/journal/actions";
import { authorLabel } from "@/lib/journal/authors";
import { authorFor } from "@/lib/journal/owners";

export const metadata: Metadata = { title: "New entry - Journal - Obsidura", robots: { index: false, follow: false } };

export default async function NewEntryPage() {
  const user = await requireUser("/journal/new");
  const author = authorFor(user);
  if (!author) redirect("/journal");
  return (
    <JournalShell kicker={`journal — ${authorLabel(author)}`} title="New entry">
      <EntryForm action={createEntryAction} submitLabel="Publish" cancelHref={`/journal/${author.slug}`} />
    </JournalShell>
  );
}
