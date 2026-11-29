"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { isTestUser } from "@/lib/auth/test-account";
import { db, schema } from "@/lib/db";
import { normalizeEmail } from "@/lib/db/email";

import { formatNumber } from "./format";
import { notifySubscribers, unsubscribe } from "./notify";
import { authorFor } from "./owners";
import { archiveBase, archivePath } from "./paths";

const { archiveEntries, archiveSubscribers } = schema;

const TITLE_MAX = 200;
const BODY_MAX = 50_000;

export type EntryFormState = { error?: string; title?: string; body?: string };

/** Signed in and mapped to an author, or sent away. Every action checks this itself. */
async function requireAuthor(next: string) {
  const base = await archiveBase();
  const user = await requireUser(archivePath(base, next));
  const author = authorFor(user);
  if (!author) redirect(archivePath(base));
  return { user, author, base };
}

function read(form: FormData) {
  const title = String(form.get("title") ?? "").trim().replace(/\s+/g, " ");
  const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  if (!title) return { error: "Give the entry a title.", title, body };
  if (title.length > TITLE_MAX) return { error: `Keep the title under ${TITLE_MAX} characters.`, title, body };
  if (!body) return { error: "Write the entry before publishing.", title, body };
  if (body.length > BODY_MAX) return { error: "That entry is too long.", title, body };
  return { title, body };
}

export async function createEntryAction(_prev: EntryFormState, form: FormData): Promise<EntryFormState> {
  const { user, author, base } = await requireAuthor("/new");
  const input = read(form);
  if ("error" in input) return input;

  // The number comes from the database: the next in sequence, never reused even after a delete.
  const [entry] = await db()
    .insert(archiveEntries)
    // The local test account has no row in users, so it's recorded as nobody.
    .values({ author: author.slug, title: input.title, body: input.body, createdByUserId: isTestUser(user) ? null : user.id })
    .returning({ number: archiveEntries.number, publishedAt: archiveEntries.publishedAt });

  // Subscribers hear about new entries only, never edits. Failures are logged, not shown: the entry is published.
  await notifySubscribers({ number: entry.number, author: author.slug, title: input.title, publishedAt: entry.publishedAt });

  revalidatePath("/archive", "layout");
  redirect(archivePath(base, `/${formatNumber(entry.number)}`));
}

export async function updateEntryAction(_prev: EntryFormState, form: FormData): Promise<EntryFormState> {
  const number = Number(form.get("number"));
  const { author, base } = await requireAuthor(`/${formatNumber(number)}/edit`);
  const input = read(form);
  if ("error" in input) return input;

  // Scoped to the signed-in author: nobody can edit another author's entry, whatever the form says.
  const updated = await db()
    .update(archiveEntries)
    .set({ title: input.title, body: input.body })
    .where(and(eq(archiveEntries.author, author.slug), eq(archiveEntries.number, number)))
    .returning({ number: archiveEntries.number });
  if (!updated.length) return { error: "That entry no longer exists.", ...input };

  revalidatePath("/archive", "layout");
  redirect(archivePath(base, `/${formatNumber(number)}`));
}

export async function deleteEntryAction(form: FormData): Promise<void> {
  const number = Number(form.get("number"));
  const { author, base } = await requireAuthor(`/${formatNumber(number)}`);
  await db()
    .delete(archiveEntries)
    .where(and(eq(archiveEntries.author, author.slug), eq(archiveEntries.number, number)));

  revalidatePath("/archive", "layout");
  redirect(archivePath(base));
}

export type SubscribeState = { ok?: boolean; error?: string };

/** "Receive new entries.": keeps the address. Sending the emails is a separate step, not built yet. */
export async function subscribeAction(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  // A field people never see; anything in it is a bot.
  if (String(form.get("website") ?? "")) return { ok: true };
  const email = normalizeEmail(String(form.get("email") ?? ""));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: "Enter a valid email address." };
  try {
    await db().insert(archiveSubscribers).values({ email }).onConflictDoNothing();
  } catch {
    return { error: "Couldn't save that just now. Try again shortly." };
  }
  // Same answer whether or not the address was already on the list, so the form can't be used to check who is.
  return { ok: true };
}

/** The Unsubscribe button on /unsubscribe (reached from the link in each email). */
export async function unsubscribeAction(_prev: { done?: boolean }, form: FormData): Promise<{ done?: boolean }> {
  await unsubscribe(String(form.get("token") ?? ""));
  // Same answer for an unknown or already-used link: there's nothing more to undo either way.
  return { done: true };
}
