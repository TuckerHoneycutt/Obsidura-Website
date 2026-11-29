import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { connection } from "next/server";

import { db, schema } from "@/lib/db";

import { AUTHORS } from "./authors";

const { journalEntries } = schema;

export type JournalEntry = {
  id: string;
  author: string;
  slug: string;
  title: string;
  body: string;
  category: string;
  publishedAt: Date;
  updatedAt: Date;
};

const columns = {
  id: journalEntries.id,
  author: journalEntries.author,
  slug: journalEntries.slug,
  title: journalEntries.title,
  body: journalEntries.body,
  category: journalEntries.category,
  publishedAt: journalEntries.publishedAt,
  updatedAt: journalEntries.updatedAt,
};

// Locally there's no database: show sample entries so the pages can be designed and checked.
function devSample(): JournalEntry[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const sample = (author: string, slug: string, title: string, daysAgo: number, body: string, category: string): JournalEntry => ({
    id: `${author}-${slug}`,
    author,
    slug,
    title,
    body,
    category,
    publishedAt: new Date(now - daysAgo * day),
    updatedAt: new Date(now - daysAgo * day),
  });
  return [
    sample(AUTHORS[2].slug, "sample-entry", "A sample entry", 0, "This is sample text shown only in local development.\n\nReal entries come from the database.", "product"),
    sample(AUTHORS[0].slug, "another-sample", "Another sample entry", 2, "Sample text for layout checks.", "company"),
    sample(AUTHORS[1].slug, "third-sample", "A third sample entry", 9, "More sample text.", "engineering"),
    sample(AUTHORS[2].slug, "fourth-sample", "A fourth sample entry", 9, "Two entries on one day.", "notes"),
    sample(AUTHORS[0].slug, "fifth-sample", "An older sample entry", 40, "From last month.", "company"),
  ];
}

async function guard<T>(query: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await query();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") return fallback();
    throw error;
  }
}

/** Entries newest first, optionally for one author. */
export async function listEntries(author?: string): Promise<JournalEntry[]> {
  // Entries change at any time: render per request, never at build (there's no database during the build).
  await connection();
  return guard(
    () =>
      db()
        .select(columns)
        .from(journalEntries)
        .where(author ? eq(journalEntries.author, author) : undefined)
        .orderBy(desc(journalEntries.publishedAt)),
    () => devSample().filter((e) => !author || e.author === author),
  );
}

export async function getEntry(author: string, slug: string): Promise<JournalEntry | null> {
  await connection();
  return guard(
    async () => {
      const [row] = await db()
        .select(columns)
        .from(journalEntries)
        .where(and(eq(journalEntries.author, author), eq(journalEntries.slug, slug)))
        .limit(1);
      return row ?? null;
    },
    () => devSample().find((e) => e.author === author && e.slug === slug) ?? null,
  );
}
