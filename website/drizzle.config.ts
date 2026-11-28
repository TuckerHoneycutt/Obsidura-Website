import { defineConfig } from "drizzle-kit";

// `npm run db:generate` writes SQL migrations from lib/db/schema.ts into netlify/database/migrations/,
// which Netlify applies automatically: before a production deploy is published, and on every deploy preview
// (each preview gets its own database branch copied from production).
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./netlify/database/migrations",
  casing: "snake_case",
  dbCredentials: { url: process.env.NETLIFY_DB_URL ?? "" },
  strict: true,
});
