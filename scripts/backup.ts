/* npm run backup — dumps the whole PostgreSQL database (every user) to data/backups/ (or the folder given as the first argument).
   Uses pg_dump's custom format; restore with: pg_restore -d <database> <file>. Keeps the 30 newest backups.
   pg_dump must be on PATH, or set PG_DUMP to its full path (e.g. C:\Program Files\PostgreSQL\19\bin\pg_dump.exe). */
import path from "node:path";
import fs from "node:fs";
import { spawnSync } from "node:child_process";

const envFile = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const e = process.env;
const dir = process.argv[2] ?? path.join(process.cwd(), "data", "backups");
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
const file = path.join(dir, `ielts-${stamp}.dump`);
const args = e.DATABASE_URL
  ? ["--format=custom", "--file", file, e.DATABASE_URL]
  : ["--format=custom", "--file", file, "--host", e.PG_HOST || "localhost", "--port", e.PG_PORT || "5432", "--username", e.PG_USER ?? "", e.PG_DATABASE ?? ""];
// the password goes through the environment, never on the command line
const r = spawnSync(e.PG_DUMP || "pg_dump", args, { stdio: "inherit", env: { ...e, PGPASSWORD: e.PG_PASSWORD ?? "" } });
if (r.status !== 0) {
  console.error(r.error ? `Could not run pg_dump: ${r.error.message}. Set PG_DUMP in .env.local.` : "pg_dump failed.");
  process.exit(1);
}
const old = fs.readdirSync(dir).filter((f) => /^ielts-.*\.dump$/.test(f)).sort().reverse().slice(30);
for (const f of old) fs.unlinkSync(path.join(dir, f));
console.log(`✓ Backup written: ${file}`);
