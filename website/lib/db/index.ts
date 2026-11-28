import "server-only";

import { drizzle } from "drizzle-orm/netlify-db";

import * as schema from "./schema";

type Db = ReturnType<typeof makeDb>;

const makeDb = () => drizzle({ schema, casing: "snake_case" });

let cached: Db | undefined;

/**
 * The portal's database: Netlify Database (Postgres). The adapter reads the connection from Netlify
 * (NETLIFY_DB_URL in builds and functions; a local Postgres under `netlify dev`). Created lazily so pages
 * that never touch the database don't need it.
 */
export function db(): Db {
  cached ??= makeDb();
  return cached;
}

export { schema };
