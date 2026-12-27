import "server-only";
import { userDb } from "./db";

// Exports contain only the signed-in user's rows.

export const EXPORT_TABLES = ["attempts", "question_results", "mistakes", "vocab", "activity", "mocks", "content_usage", "settings", "coach_sessions"] as const;

/** Table names come from the fixed list above, never from the request, so they are safe to put in SQL. */
async function rowsOf(table: (typeof EXPORT_TABLES)[number]) {
  const { db, uid } = await userDb();
  const rows = (await db.$queryRawUnsafe(`SELECT * FROM ${table} WHERE user_id = $1 ORDER BY 1`, uid)) as Record<string, unknown>[];
  const cols = rows.length
    ? Object.keys(rows[0])
    : ((await db.$queryRawUnsafe(`SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`, table)) as { column_name: string }[]).map((c) => c.column_name);
  return { rows, cols };
}

export async function exportAll() {
  const out: Record<string, unknown[]> = {};
  for (const t of EXPORT_TABLES) out[t] = (await rowsOf(t)).rows;
  return { exportedAt: new Date().toISOString(), tables: out };
}

const cell = (v: unknown) => {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function tableCsv(table: (typeof EXPORT_TABLES)[number]): Promise<string> {
  const { rows, cols } = await rowsOf(table);
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}
