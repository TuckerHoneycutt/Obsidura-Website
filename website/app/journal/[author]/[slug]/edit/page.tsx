import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EntryForm } from "@/components/journal/entry-form";
import { JournalShell } from "@/components/journal/parts";
import { requireUser } from "@/lib/auth/session";
import { updateEntryAction } from "@/lib/journal/actions";
import { getEntry } from "@/lib/journal/data";
import { authorFor } from "@/lib/journal/owners";

export const metadata: Metadata = { title: "Edit entry - Journal - Obsidura", robots: { index: false, follow: false } };

type Params = Promise<{ author: string; slug: string }>;

export default async function EditEntryPage({ params }: { params: Params }) {
  const { author: authorSlug, slug } = await params;
  const user = await requireUser(`/journal/${authorSlug}/${slug}/edit`);
  const author = authorFor(user);
  // Only the entry's own author may edit it.
  if (!author || author.slug !== authorSlug) redirect(`/journal/${authorSlug}/${slug}`);
  const entry = await getEntry(author.slug, slug);
  if (!entry) notFound();
  return (
    <JournalShell kicker="journal — edit entry" title="Edit entry">
      <EntryForm
        action={updateEntryAction}
        slug={entry.slug}
        defaults={{ title: entry.title, body: entry.body, category: entry.category }}
        submitLabel="Save changes"
        cancelHref={`/journal/${author.slug}/${entry.slug}`}
      />
    </JournalShell>
  );
}
