import path from "path";

/** Root of all stored data. Each user's own data lives in data/users/<id>/. */
export const DATA_DIR = process.env.IELTS_DATA_DIR ?? path.join(process.cwd(), "data");
/** The single-user database from before accounts existed; copied into the first account (see lib/auth.ts). */
export const LEGACY_DB_PATH = process.env.IELTS_DB_PATH ?? path.join(DATA_DIR, "ielts.db");
export const APP_DB_PATH = path.join(DATA_DIR, "app.db");

export function userDir(userId: number): string {
  return path.join(DATA_DIR, "users", String(userId));
}
