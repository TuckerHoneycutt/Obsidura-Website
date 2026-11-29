/**
 * A local copy of the site's database, so `npm run build && npm start` runs exactly as it does on Netlify.
 *
 *   npm run db:local
 *
 * Creates the `obsidura_local` database if it's missing and applies any migrations it hasn't had yet (the same
 * files Netlify applies on deploy). Safe to run again at any time.
 * Point the app at it in .env.local:
 *
 *   NETLIFY_DB_URL=postgres://localhost:5432/obsidura_local
 *   NETLIFY_DB_DRIVER=server
 */
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

// The plain Postgres client (installed alongside @netlify/database). Typed here by hand: importing drizzle's
// node-postgres entry, or adding @types/pg, changes drizzle's types for the whole app.
type Client = {
  connect(): Promise<void>;
  query<R = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
  end(): Promise<void>;
};
const { Client } = createRequire(__filename)("pg") as { Client: new (opts: { connectionString: string }) => Client };

const NAME = "obsidura_local";
const SERVER = process.env.LOCAL_PG ?? "postgres://localhost:5432";
const MIGRATIONS = join(__dirname, "..", "netlify", "database", "migrations");

async function open(database: string): Promise<Client> {
  const client = new Client({ connectionString: `${SERVER}/${database}` });
  await client.connect();
  return client;
}

async function main() {
  const admin = await open("postgres");
  const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [NAME]);
  if (!rowCount) {
    await admin.query(`create database ${NAME}`);
    console.log(`Created database ${NAME}`);
  }
  await admin.end();

  const db = await open(NAME);

  // Which migrations this database has had. Netlify keeps its own record; this one is only for local copies.
  await db.query(
    "create table if not exists local_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const applied = await db.query<{ name: string }>("select name from local_migrations");
  const done = new Set(applied.rows.map((r) => r.name));
  for (const name of readdirSync(MIGRATIONS).sort()) {
    if (done.has(name)) continue;
    const file = readFileSync(join(MIGRATIONS, name, "migration.sql"), "utf8").replaceAll("--> statement-breakpoint", "");
    await db.query("begin");
    try {
      await db.query(file);
      await db.query("insert into local_migrations (name) values ($1)", [name]);
      await db.query("commit");
      console.log(`Applied ${name}`);
    } catch (error) {
      await db.query("rollback");
      throw new Error(`Migration ${name} failed: ${(error as Error).message}`);
    }
  }

  await db.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
