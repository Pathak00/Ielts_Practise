import "server-only";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import * as schema from "./schema";

export const DATA_DIR = path.join(process.cwd(), "data");
export const DB_PATH = process.env.IELTS_DB_PATH ?? path.join(DATA_DIR, "ielts.db");

type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

const g = globalThis as unknown as { __ieltsDb?: DB };

export function getDb(): DB {
  if (g.__ieltsDb) return g.__ieltsDb;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const sqlite = new Database(DB_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(schema.DDL);
  const db = drizzle(sqlite, { schema }) as DB;
  g.__ieltsDb = db;
  return db;
}

export { schema };
