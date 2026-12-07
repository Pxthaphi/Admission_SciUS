/**
 * Runs once on every deploy, after `prisma migrate deploy` and the seed (see the `migrate`
 * service in docker-compose.yml). Safe to run again: each step checks before it changes anything.
 *
 * The app's tables live in the `admission` schema, which Supabase's REST API does not expose.
 *
 * 1. Row Level Security on every table in `admission`, and on anything that ends up in `public`
 *    (Supabase's REST API serves `public` to anyone holding the anon key). With RLS on and no
 *    policies, the anon key reads and writes nothing. The app connects as `postgres`, the table
 *    owner, so it is not affected.
 * 2. Realtime: puts the app's tables in the `supabase_realtime` publication, so inserts,
 *    updates and deletes are broadcast. Server code with the service role key receives them;
 *    a browser using the anon key also needs a grant and a policy (see DEPLOY.md).
 * 3. Storage: makes sure the private `admission` bucket exists, then uploads, replaces, reads
 *    back and deletes a small test file, so a broken storage setup fails the deploy here
 *    instead of on a student's first upload.
 */
import { Pool } from "pg";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "admission";
const APP_SCHEMA = "admission";
const MAX_FILE_BYTES = 10 * 1024 * 1024; // matches the upload route
// Account data stays out of realtime even though RLS would also block it.
const REALTIME_SKIP = new Set(["_prisma_migrations", "Admin"]);

const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("setup: DATABASE_URL is not set");
  process.exit(1);
}

async function setupDatabase() {
  const pool = new Pool({ connectionString: dbUrl });
  try {
    const tables = await pool.query<{ schema: string; name: string; rls: boolean }>(
      `select n.nspname as schema, c.relname as name, c.relrowsecurity as rls
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname in ($1, 'public') and c.relkind in ('r', 'p')
        order by 1, 2`,
      [APP_SCHEMA]
    );

    for (const t of tables.rows) {
      if (!t.rls) await pool.query(`alter table ${ident(t.schema)}.${ident(t.name)} enable row level security`);
    }
    const appTables = tables.rows.filter((t) => t.schema === APP_SCHEMA).map((t) => t.name);
    if (appTables.length === 0) throw new Error(`no tables in schema "${APP_SCHEMA}"; did the migration run?`);
    console.log(`setup: row level security is on for ${tables.rowCount} tables (${appTables.length} in ${APP_SCHEMA})`);

    await pool.query(`
      do $$ begin
        if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
          create publication supabase_realtime;
        end if;
      end $$;`);
    const published = await pool.query<{ tablename: string }>(
      `select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = $1`,
      [APP_SCHEMA]
    );
    const already = new Set(published.rows.map((r) => r.tablename));
    const toAdd = appTables.filter((n) => !REALTIME_SKIP.has(n) && !already.has(n));
    for (const name of toAdd) {
      await pool.query(`alter publication supabase_realtime add table ${ident(APP_SCHEMA)}.${ident(name)}`);
    }
    console.log(`setup: realtime publishes ${already.size + toAdd.length} tables (${toAdd.length} added now)`);
  } finally {
    await pool.end();
  }
}

async function setupStorage() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.log("setup: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set, skipping storage");
    return;
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Storage runs its own migrations on start; wait for it rather than failing the deploy.
  let buckets: { name: string; public: boolean }[] | null = null;
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await supabase.storage.listBuckets();
    if (!error && data) {
      buckets = data;
      break;
    }
    if (attempt >= 30) throw new Error(`storage is not reachable at ${url}: ${error?.message}`);
    await new Promise((r) => setTimeout(r, 4000));
  }

  const options = { public: false, fileSizeLimit: MAX_FILE_BYTES };
  const existing = buckets.find((b) => b.name === BUCKET);
  const { error } = existing
    ? await supabase.storage.updateBucket(BUCKET, options)
    : await supabase.storage.createBucket(BUCKET, options);
  if (error) throw new Error(`bucket "${BUCKET}": ${error.message}`);
  console.log(`setup: private bucket "${BUCKET}" ${existing ? "checked" : "created"}`);

  const files = supabase.storage.from(BUCKET);
  const path = "_setup-check/storage.txt";
  const first = await files.upload(path, new Blob(["first"], { type: "text/plain" }), { upsert: true });
  if (first.error) throw new Error(`storage upload: ${first.error.message}`);
  const second = await files.upload(path, new Blob(["second"], { type: "text/plain" }), { upsert: true });
  if (second.error) throw new Error(`storage replace: ${second.error.message}`);
  const read = await files.download(path);
  if (read.error || (await read.data.text()) !== "second") {
    throw new Error(`storage read back: ${read.error?.message ?? "content did not match"}`);
  }
  const removed = await files.remove([path]);
  if (removed.error) throw new Error(`storage delete: ${removed.error.message}`);
  console.log("setup: storage upload, replace, read and delete all work");
}

function ident(name: string) {
  return `"${name.replace(/"/g, '""')}"`;
}

try {
  await setupDatabase();
  await setupStorage();
  console.log("setup: done");
} catch (e) {
  console.error("setup failed:", e instanceof Error ? e.message : e);
  process.exit(1);
}
