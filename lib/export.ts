import "server-only";
import path from "node:path";
import fs from "node:fs";
import { getDb, DATA_DIR } from "./db";

export const EXPORT_TABLES = ["attempts", "question_results", "mistakes", "vocab", "activity", "mocks", "content_usage", "settings"] as const;

export function exportAll() {
  const client = getDb().$client;
  const out: Record<string, unknown[]> = {};
  for (const t of EXPORT_TABLES) out[t] = client.prepare(`SELECT * FROM ${t}`).all();
  return { exportedAt: new Date().toISOString(), tables: out };
}

const cell = (v: unknown) => {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function tableCsv(table: (typeof EXPORT_TABLES)[number]): string {
  const rows = getDb().$client.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
  const cols = rows.length ? Object.keys(rows[0]) : (getDb().$client.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}

/** Consistent online backup of the SQLite file (safe while the app is running). */
export async function backupDb(dir = path.join(DATA_DIR, "backups")): Promise<string> {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
  const file = path.join(dir, `ielts-${stamp}.db`);
  await getDb().$client.backup(file);
  return file;
}
