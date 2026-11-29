import "server-only";

import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";

import { db, schema } from "@/lib/db";

const { archiveEntries } = schema;

export type ArchiveEntry = {
  number: number;
  author: string;
  title: string;
  body: string;
  publishedAt: Date;
  updatedAt: Date;
};

const columns = {
  number: archiveEntries.number,
  author: archiveEntries.author,
  title: archiveEntries.title,
  body: archiveEntries.body,
  publishedAt: archiveEntries.publishedAt,
  updatedAt: archiveEntries.updatedAt,
};

// Without a database (a bare `npm run dev`), the archive reads as empty instead of failing. Never in production.
async function guard<T>(query: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await query();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") return fallback;
    throw error;
  }
}

/** Entries newest first, optionally for one author. */
export async function listEntries(author?: string): Promise<ArchiveEntry[]> {
  // Entries change at any time: render per request, never at build (there's no database during the build).
  await connection();
  return guard(
    () =>
      db()
        .select(columns)
        .from(archiveEntries)
        .where(author ? eq(archiveEntries.author, author) : undefined)
        .orderBy(desc(archiveEntries.number)),
    [],
  );
}

export async function getEntry(number: number): Promise<ArchiveEntry | null> {
  await connection();
  if (!Number.isSafeInteger(number) || number < 1) return null;
  return guard(async () => {
    const [row] = await db().select(columns).from(archiveEntries).where(eq(archiveEntries.number, number)).limit(1);
    return row ?? null;
  }, null);
}

/** "/005" → 5; anything that isn't a plain positive number → null. */
export function parseNumber(segment: string): number | null {
  return /^\d{1,9}$/.test(segment) && Number(segment) > 0 ? Number(segment) : null;
}
