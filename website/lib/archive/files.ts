import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { getStore } from "@netlify/blobs";

/** Images shown inline in entries. Anything else is offered as a download. */
export const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
/** Netlify functions take request bodies up to 6 MB; the editor shrinks large photos to fit under this. */
export const MAX_UPLOAD_BYTES = 4_500_000;

export type FileMeta = { name: string; type: string; size: number; uploadedBy: string; uploadedAt: string };

type FileStore = {
  put(id: string, data: ArrayBuffer, meta: FileMeta): Promise<void>;
  get(id: string): Promise<{ data: ArrayBuffer; meta: FileMeta } | null>;
};

// Locally there's no Netlify Blobs: files go to .uploads/ (git-ignored) instead. Only in development, or in a
// local production build that opts in with ARCHIVE_LOCAL_FILES=1; on Netlify a missing store is an error, never
// a silent write to a disk that disappears.
const LOCAL_DIR = join(process.cwd(), ".uploads");
const localStore: FileStore = {
  async put(id, data, meta) {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(join(LOCAL_DIR, id), Buffer.from(data));
    await writeFile(join(LOCAL_DIR, `${id}.json`), JSON.stringify(meta));
  },
  async get(id) {
    try {
      const [data, meta] = await Promise.all([
        readFile(join(LOCAL_DIR, id)),
        readFile(join(LOCAL_DIR, `${id}.json`), "utf8"),
      ]);
      return { data: new Uint8Array(data).buffer, meta: JSON.parse(meta) as FileMeta };
    } catch {
      return null;
    }
  },
};

function fileStore(): FileStore {
  try {
    const store = getStore({ name: "archive-files", consistency: "strong" });
    return {
      async put(id, data, meta) {
        await store.set(id, data, { metadata: meta });
      },
      async get(id) {
        const found = await store.getWithMetadata(id, { type: "arrayBuffer" });
        return found ? { data: found.data, meta: found.metadata as FileMeta } : null;
      },
    };
  } catch (error) {
    const localAllowed = process.env.NODE_ENV !== "production" || process.env.ARCHIVE_LOCAL_FILES === "1";
    // The package throws MissingBlobsEnvironmentError (not exported) when there is no Netlify context.
    if (error instanceof Error && error.name === "MissingBlobsEnvironmentError" && localAllowed) return localStore;
    throw error;
  }
}

/** File ids: 16 random hex characters, so they can't be guessed or listed. */
export const isFileId = (id: string) => /^[a-f0-9]{16}$/.test(id);

export async function saveFile(data: ArrayBuffer, meta: FileMeta): Promise<string> {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await fileStore().put(id, data, meta);
  return id;
}

export async function loadFile(id: string) {
  return isFileId(id) ? fileStore().get(id) : null;
}

/** A name safe for a URL and a download: letters, digits, dot, dash, underscore. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|-+$/g, "")
    .slice(-100);
  return cleaned || "file";
}

/** Where an uploaded file is served from, on either host (/api is shared). */
export const fileUrl = (id: string, name: string) => `/api/archive/files/${id}/${safeFileName(name)}`;
