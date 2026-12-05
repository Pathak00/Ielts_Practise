/* npm run backup — copies the SQLite database to data/backups/ (or the folder given as the first argument).
   Uses SQLite's online backup, so it is safe while the app is running. Keeps the 30 newest backups. */
import path from "node:path";
import fs from "node:fs";
import Database from "better-sqlite3";

const dbPath = process.env.IELTS_DB_PATH ?? path.join(process.cwd(), "data", "ielts.db");
const dir = process.argv[2] ?? path.join(process.cwd(), "data", "backups");
if (!fs.existsSync(dbPath)) {
  console.error(`No database at ${dbPath}`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
const file = path.join(dir, `ielts-${stamp}.db`);
const db = new Database(dbPath, { readonly: true });
db.backup(file)
  .then(() => {
    db.close();
    const old = fs.readdirSync(dir).filter((f) => /^ielts-.*\.db$/.test(f)).sort().reverse().slice(30);
    for (const f of old) fs.unlinkSync(path.join(dir, f));
    console.log(`✓ Backup written: ${file}`);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
