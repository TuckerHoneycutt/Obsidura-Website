import "server-only";

import { asc } from "drizzle-orm";
import { connection } from "next/server";

import { db, schema } from "@/lib/db";

const { archiveEntries } = schema;

export type ArchiveEntry = {
  /** Its place in the archive, oldest first (1, 2, 3…). Recounted on every read, so deleting an entry closes the gap. */
  number: number;
  /** A fixed id for editing and deleting; never shown. */
  key: number;
  author: string;
  title: string;
  body: string;
  publishedAt: Date;
  updatedAt: Date;
};

const columns = {
  key: archiveEntries.number,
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

/** Every entry, oldest first, each numbered by its place. The archive is small enough to read whole. */
async function numbered(): Promise<ArchiveEntry[]> {
  // Entries change at any time: render per request, never at build (there's no database during the build).
  await connection();
  const rows = await guard(
    () => db().select(columns).from(archiveEntries).orderBy(asc(archiveEntries.publishedAt), asc(archiveEntries.number)),
    [],
  );
  return rows.map((row, i) => ({ ...row, number: i + 1 }));
}

/** Entries newest first, optionally for one author (numbered across the whole archive). */
export async function listEntries(author?: string): Promise<ArchiveEntry[]> {
  const all = await numbered();
  return all.filter((e) => !author || e.author === author).reverse();
}

/** The entry at this place in the archive (/005 is the fifth). */
export async function getEntry(number: number): Promise<ArchiveEntry | null> {
  if (!Number.isSafeInteger(number) || number < 1) return null;
  return (await numbered())[number - 1] ?? null;
}

/** Where the entry with this fixed id currently sits. */
export async function numberOf(key: number): Promise<number | null> {
  return (await numbered()).find((e) => e.key === key)?.number ?? null;
}

/** "/005" → 5; anything that isn't a plain positive number → null. */
export function parseNumber(segment: string): number | null {
  return /^\d{1,9}$/.test(segment) && Number(segment) > 0 ? Number(segment) : null;
}
