/**
 * Puts back student profile fields wiped by the profile-save bug (fixed 2026-12-21): saving one
 * section of /student/profile wrote null into the other two, because Zod 4 turned every field
 * that was not sent into null.
 *
 * Every save is in the audit log (UPDATE_PROFILE) with the record as it was before (oldValue)
 * and what was written (newValue), so each student's intended values can be rebuilt:
 *   - a save changes only the section the student was editing: the one with values in newValue
 *     (each section has required fields, so the edited one always has some); nulls written to
 *     the other sections are the bug and are ignored;
 *   - a value in oldValue that differs from what we rebuilt and is not null was set by someone
 *     else in between (staff, an import), so it wins.
 * A field is restored only when it is empty now; anything filled in again since is kept.
 *
 * Run it only after the fix is deployed, or the next save wipes the fields again.
 *
 * On the server (the migrate image has this script and DATABASE_URL):
 *   docker compose run --rm migrate bun run scripts/restore-wiped-profiles.ts           # dry run, reads only
 *   docker compose run --rm migrate bun run scripts/restore-wiped-profiles.ts --apply   # write
 * Elsewhere: DATABASE_URL=... bun run scripts/restore-wiped-profiles.ts [--apply]
 * (Bun also reads .env.local, which points at the local test database: set DATABASE_URL explicitly.)
 */
import { Client } from "pg";

const SECTIONS: Record<string, string[]> = {
  personal: ["dateOfBirth", "phone", "email", "school", "province"],
  address: ["addressNo", "moo", "village", "soi", "road", "subDistrict", "district", "addressProvince", "postalCode", "homePhone"],
  parent: ["parentName", "parentRelation", "parentPhone", "parentEmail"],
};
const FIELDS = Object.values(SECTIONS).flat();
const apply = process.argv.includes("--apply");

type Values = Record<string, unknown>;
const isSet = (v: unknown) => v !== null && v !== undefined && v !== "";
const same = (a: unknown, b: unknown) => (isSet(a) ? String(a) : null) === (isSet(b) ? String(b) : null);

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL");
const db = new Client({ connectionString: url });
await db.connect();
console.log(`Database: ${new URL(url).host}${new URL(url).pathname}  (${apply ? "APPLY" : "dry run"})\n`);

const { rows: logs } = await db.query<{ targetId: number; oldValue: Values | null; newValue: Values | null }>(
  `select "targetId", "oldValue", "newValue" from admission."AuditLog"
   where action = 'UPDATE_PROFILE' and "targetTable" = 'Student'
   order by "targetId", "createdAt", id`,
);

// Rebuild what each student meant their record to hold
const intended = new Map<number, Values>();
for (const log of logs) {
  const state = intended.get(log.targetId) ?? {};
  const before = log.oldValue ?? {};
  const written = log.newValue ?? {};

  for (const [k, v] of Object.entries(before)) {
    if (!(k in state) || (isSet(v) && !same(v, state[k]))) state[k] = v;
  }
  const edited = Object.values(SECTIONS).filter((keys) => keys.some((k) => isSet(written[k])));
  for (const keys of edited) for (const k of keys) if (k in written) state[k] = written[k];

  intended.set(log.targetId, state);
}

const ids = [...intended.keys()];
const { rows: students } = ids.length
  ? await db.query(
      `select id, "examId", prefix, "firstName", "lastName", ${FIELDS.map((f) => `"${f}"`).join(", ")}
       from admission."Student" where id = any($1)`,
      [ids],
    )
  : { rows: [] as Values[] };

const plan: { id: number; label: string; restore: Values }[] = [];
for (const s of students) {
  const state = intended.get(s.id as number)!;
  const restore: Values = {};
  for (const f of FIELDS) if (!isSet(s[f]) && isSet(state[f])) restore[f] = state[f];
  if (Object.keys(restore).length) {
    plan.push({ id: s.id as number, label: `#${s.id} ${s.examId ?? "-"} ${s.prefix ?? ""}${s.firstName} ${s.lastName}`, restore });
  }
}

const show = (k: string, v: unknown) => (k === "dateOfBirth" ? String(v).slice(0, 10) : String(v));
for (const p of plan) {
  console.log(p.label);
  for (const [k, v] of Object.entries(p.restore)) console.log(`    ${k}: ${show(k, v)}`);
}
const fieldCount = plan.reduce((n, p) => n + Object.keys(p.restore).length, 0);
console.log(`\n${logs.length} profile saves read, ${intended.size} students. To restore: ${plan.length} students, ${fieldCount} fields.`);

if (apply && plan.length) {
  await db.query("begin");
  try {
    for (const p of plan) {
      const keys = Object.keys(p.restore);
      const values = keys.map((k) => (k === "dateOfBirth" ? new Date(String(p.restore[k])) : p.restore[k]));
      await db.query(
        `update admission."Student" set ${keys.map((k, i) => `"${k}" = $${i + 2}`).join(", ")}, "updatedAt" = now() where id = $1`,
        [p.id, ...values],
      );
      await db.query(
        `insert into admission."AuditLog" ("userId", "userRole", action, "targetTable", "targetId", "newValue")
         values (0, 'system', 'RESTORE_PROFILE', 'Student', $1, $2)`,
        [p.id, JSON.stringify(p.restore)],
      );
    }
    await db.query("commit");
    console.log("Applied.");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
} else if (!apply) {
  console.log("Dry run: nothing written. Add --apply to write.");
}

await db.end();
