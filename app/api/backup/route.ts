import fs from "node:fs";
import path from "node:path";
import { backupDb } from "@/lib/export";

/** Writes a backup into data/backups/ and also downloads it. */
export async function GET() {
  const file = await backupDb();
  const buf = fs.readFileSync(file);
  return new Response(buf, {
    headers: { "content-type": "application/vnd.sqlite3", "content-disposition": `attachment; filename="${path.basename(file)}"` },
  });
}
