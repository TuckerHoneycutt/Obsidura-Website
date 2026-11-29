"use server";

import { and, eq, like } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";

import { getCategory } from "./categories";
import { authorFor } from "./owners";

const { journalEntries } = schema;

const TITLE_MAX = 200;
const BODY_MAX = 50_000;

export type JournalFormState = { error?: string; title?: string; body?: string; category?: string };

/** Signed in and mapped to an author, or sent away. Every action checks this itself. */
async function requireAuthor(next: string) {
  const user = await requireUser(next);
  const author = authorFor(user);
  if (!author) redirect("/journal");
  return { user, author };
}

function read(form: FormData) {
  const title = String(form.get("title") ?? "").trim().replace(/\s+/g, " ");
  const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  const category = String(form.get("category") ?? "");
  if (!title) return { error: "Give the entry a title.", title, body, category };
  if (title.length > TITLE_MAX) return { error: `Keep the title under ${TITLE_MAX} characters.`, title, body, category };
  if (!body) return { error: "Write something before publishing.", title, body, category };
  if (body.length > BODY_MAX) return { error: "That entry is too long.", title, body, category };
  if (!getCategory(category)) return { error: "Pick a category.", title, body, category };
  return { title, body, category };
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return base || "entry";
}

/** A slug not yet used by this author: `title`, then `title-2`, `title-3`, … */
async function freeSlug(author: string, base: string): Promise<string> {
  const taken = new Set(
    (
      await db()
        .select({ slug: journalEntries.slug })
        .from(journalEntries)
        .where(and(eq(journalEntries.author, author), like(journalEntries.slug, `${base}%`)))
    ).map((r) => r.slug),
  );
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

export async function createEntryAction(_prev: JournalFormState, form: FormData): Promise<JournalFormState> {
  const { user, author } = await requireAuthor("/journal/new");
  const input = read(form);
  if ("error" in input) return input;

  const slug = await freeSlug(author.slug, slugify(input.title));
  await db()
    .insert(journalEntries)
    .values({
      author: author.slug,
      slug,
      title: input.title,
      body: input.body,
      category: input.category,
      createdByUserId: user.id,
    });

  revalidatePath("/journal", "layout");
  redirect(`/journal/${author.slug}/${slug}`);
}

export async function updateEntryAction(_prev: JournalFormState, form: FormData): Promise<JournalFormState> {
  const slug = String(form.get("slug") ?? "");
  const { author } = await requireAuthor("/journal");
  const input = read(form);
  if ("error" in input) return input;

  // Scoped to the signed-in author: nobody can edit another author's entry, whatever the form says.
  const updated = await db()
    .update(journalEntries)
    .set({ title: input.title, body: input.body, category: input.category })
    .where(and(eq(journalEntries.author, author.slug), eq(journalEntries.slug, slug)))
    .returning({ slug: journalEntries.slug });
  if (!updated.length) return { error: "That entry no longer exists.", ...input };

  revalidatePath("/journal", "layout");
  redirect(`/journal/${author.slug}/${slug}`);
}

export async function deleteEntryAction(form: FormData): Promise<void> {
  const slug = String(form.get("slug") ?? "");
  const { author } = await requireAuthor("/journal");
  await db()
    .delete(journalEntries)
    .where(and(eq(journalEntries.author, author.slug), eq(journalEntries.slug, slug)));

  revalidatePath("/journal", "layout");
  redirect(`/journal/${author.slug}`);
}
