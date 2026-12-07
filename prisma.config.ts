import { defineConfig } from "prisma/config";

/** The Postgres schema that holds every app table (see `schemas` in schema.prisma). */
const APP_SCHEMA = "admission";

/**
 * Prisma CLI (migrate, studio) only. The `schema` URL parameter also puts Prisma's own
 * `_prisma_migrations` table in the app schema instead of `public`. The app itself connects
 * with the plain DATABASE_URL; its queries name the schema on every table.
 */
function migrateUrl() {
  const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!raw) return undefined;
  const url = new URL(raw);
  if (!url.searchParams.has("schema")) url.searchParams.set("schema", APP_SCHEMA);
  return url.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "bun run prisma/seed.ts",
  },
  datasource: {
    url: migrateUrl()!,
  },
});
